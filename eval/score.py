"""Compare recorded suggestions with the labeled meetings."""

import json
import re
import statistics
import sys
from collections import Counter
from pathlib import Path


def words(s):
    return set(re.findall(r"\w+", s.casefold())) - set(
        "a an the to we agreed decided by on will i".split()
    )


def match(a, b):
    a, b = words(a), words(b)
    if bool(a & {"never", "not", "no"}) != bool(b & {"never", "not", "no"}):
        return 0
    return 2 * len(a & b) / max(1, len(a) + len(b))


def measure(row, truth):
    c = Counter()
    c["unsupported"] = len(row.get("unsupported", []))
    c["failures"] = int("error" in row)
    for kind, expected in zip(("decisions", "actions"), truth[3:]):
        predicted = row.get(kind, [])
        titles = [a if kind == "decisions" else a["title"] for a in predicted]
        pairs = sorted(
            (-match(t, g[0]), i, j)
            for i, t in enumerate(titles)
            for j, g in enumerate(expected)
        )
        links = {}
        for negative, i, j in pairs:
            if negative <= -0.60 and i not in links and j not in links.values():
                links[i] = j
        c[kind] += len(predicted)
        c["truth_" + kind] += len(expected)
        c["matched_" + kind] += len(links)
        for i, pred in enumerate(predicted):
            ref = row["refs"].get(kind[0] + str(i), {})
            good = False
            if i in links:
                g = expected[links[i]]
                good = ref.get("line") == g[1]
                if "unsupported" in row:
                    good = good and ref.get("quote") == truth[2][g[1] - 1]
                c["line"] += good
                if kind == "actions":
                    owner = pred["assignee"].strip().casefold() == g[2].casefold()
                    due = pred["due_date"] == g[3]
                    c["owner"] += owner
                    c["due"] += due
                    good = good and owner and due
            # Historical files predate automatic checks. All their refs were unverified.
            flag = bool(ref.get("reasons")) or not ref.get("line")
            if "unsupported" not in row:
                flag = flag or not ref.get("verified")
            if "unsupported" not in row and kind == "actions":
                flag = (
                    flag
                    or not pred["due_date"]
                    or pred["assignee"].casefold()
                    in {"", "tbd", "unknown", "unassigned", "someone", "team"}
                )
            c["wrong"] += not good
            c["flagged"] += flag
            c["caught"] += flag and not good
            c["fine_flagged"] += flag and good
    return c


def metrics(c):
    def ratio(a, b):
        return 100 * a / b if b else None

    d, a = c["matched_decisions"], c["matched_actions"]
    n = c["decisions"] + c["actions"]
    return dict(
        precision=ratio(d, c["decisions"]),
        recall=ratio(d, c["truth_decisions"]),
        unmatched=ratio(n - a - d, n),
        owner=ratio(c["owner"], a),
        due=ratio(c["due"], a),
        evidence=ratio(c["line"], n),
        catch=ratio(c["caught"], c["wrong"]),
        flag_precision=ratio(c["caught"], c["flagged"]),
        flag_rate=ratio(c["flagged"], n),
        flags_plus_unsupported=ratio(
            c["flagged"] + c["unsupported"], n + c["unsupported"]
        ),
        action_recall=ratio(a, c["truth_actions"]),
        fine=ratio(c["fine_flagged"], c["flagged"]),
    )


def score(label):
    recorded = {"dev": "dev", "held-sample": "held"}
    split = recorded.get(label, "held" if label in {"held", "held-4b"} else "dev")
    repeats = 1 if label in recorded or label in {"dev-4b", "held-4b"} else 3
    truth = json.loads(Path(f"eval/{split}.json").read_text())
    output = (
        Path(f"eval/results/{split}.jsonl")
        if label in recorded
        else Path(f"review/logs/{label}.jsonl")
    )
    rows = list(map(json.loads, output.read_text().splitlines()))
    assert [(r["run"], r["case"]) for r in rows] == [
        (n, i) for n in range(repeats) for i in range(len(truth))
    ]
    runs = [Counter() for i in range(repeats)]
    signatures = [set() for _ in truth]
    for r in rows:
        i = r["case"]
        runs[r["run"]].update(measure(r, truth[i]))
        if "error" not in r:
            signatures[i].add(
                json.dumps([r["decisions"], r["actions"], r["refs"]], sort_keys=True)
            )
    total = sum(runs, Counter())
    print(label, total)
    for i, counts in enumerate(runs):
        print("pass", i + 1, dict(counts))
    print("recorded seconds", round(sum(r["seconds"] for r in rows), 2))
    if repeats > 1:
        print(
            "identical",
            sum(
                len(s) == 1 and not any("error" in r for r in rows if r["case"] == i)
                for i, s in enumerate(signatures)
            ),
            len(truth),
        )
    for name, value in metrics(total).items():
        values = [metrics(c)[name] for c in runs]
        print(
            name,
            round(value, 2) if value is not None else "NA",
            [round(x, 2) if x is not None else "NA" for x in values],
            "variance",
            round(statistics.pvariance(values), 3)
            if repeats > 1 and None not in values
            else "NA",
        )


if __name__ == "__main__":
    score(sys.argv[1])
