"""Usage: python scripts/upgrades.py ../resolve-v1"""

import os, subprocess, sqlite3, sys, tempfile, shutil
from pathlib import Path


def snapshot(path, columns=None):
    with sqlite3.connect(path) as db:
        assert db.execute("pragma integrity_check").fetchone() == ("ok",)
        if not columns:
            columns = {
                t: [row[1] for row in db.execute(f"pragma table_info({t})")]
                for t in ["meetings", "summaries", "action_items", "analysis_jobs"]
            }
        return columns, {
            t: list(db.execute(f"select {','.join(cols)} from {t} order by 1"))
            for t, cols in columns.items()
            if cols
        }


with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    for label, repo, ref in [
        ("v1", Path(sys.argv[1]), "HEAD"),
        ("v2", Path.cwd(), "57d0596"),
    ]:
        src = root / label
        src.mkdir()
        archive = subprocess.check_output(
            ["git", "archive", ref, "backend", "database/.gitkeep", "seed_data.py"],
            cwd=repo,
        )
        subprocess.run(["tar", "-x", "-C", src], input=archive, check=True)
        path = root / (label + ".db")

        def run(*args, cwd=None):
            subprocess.run(
                [sys.executable, *args],
                cwd=cwd,
                check=True,
                env={**os.environ, "RESOLVE_DB": str(path)},
            )

        run("seed_data.py", cwd=src)
        cols, original = snapshot(path)
        shutil.copyfile(path, root / "backup")
        for i in range(2):
            run("-c", "from backend.database import init_db;init_db()")
            assert snapshot(path, cols)[1] == original
        print(
            label,
            {k: len(v) for k, v in original.items()},
            "all original columns and rows equal twice",
        )
        shutil.copyfile(root / "backup", path)
        assert snapshot(path)[1] == original
        print(label, "offline restore ok")
