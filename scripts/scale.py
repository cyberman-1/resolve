import httpx, resource, time, os, subprocess, statistics, tempfile

with httpx.Client(base_url="http://127.0.0.1:8889/api/", timeout=60) as c:
    assert c.get("ai/status").json()["database"].endswith("/scale.db")

    def timed(method, path, **kw):
        t = time.monotonic()
        r = c.request(method, path, **kw).raise_for_status()
        print(
            path,
            round((time.monotonic() - t) * 1000, 1),
            "ms",
            len(r.content),
            "bytes",
            flush=True,
        )
        return r

    with tempfile.TemporaryFile() as f:
        f.truncate(310_000_000)
        r = c.post(
            "meetings/upload-file",
            data={"title": "Oversize"},
            files={"file": ("big.txt", f)},
        )
        print("310 MB", r.status_code, flush=True)
        assert r.status_code == 413
    transcript = (
        "\n".join(f"Kim: Note {i} for next review." for i in range(9998))
        + "\nKim: We approve plan.\nKim: I will send minutes tomorrow. Markerunique"
    )
    assert len(transcript.splitlines()) == 10000
    mid = timed(
        "POST",
        "meetings/upload-file",
        data={"title": "Three hours"},
        files={"file": ("scale.txt", transcript)},
    ).json()["id"]
    timed("POST", f"ai/generate/{mid}")
    results = []
    for i in range(20):
        t = time.monotonic()
        assert c.get("dashboard/search?q=markerunique").json()["Transcript"]
        results.append((time.monotonic() - t) * 1000)
    print("search median/p95 ms", statistics.median(results), sorted(results)[18])
    for fmt in ["ics", "md", "csv", "txt", "json"]:
        timed("GET", f"meetings/{mid}/download?format=" + fmt)
    print(
        "RSS KiB",
        subprocess.check_output(
            ["ps", "-p", os.environ["SPID"], "-o", "rss="], text=True
        ),
    )
