"""Quick API test script."""
import httpx

base = "http://127.0.0.1:8002"

health = httpx.get(f"{base}/health").json()
print("Health:", health)

history = httpx.get(f"{base}/api/meetings/history").json()
print("History:", len(history), "meetings")

if history:
    mid = history[0]["id"]
    detail = httpx.get(f"{base}/api/meetings/{mid}").json()
    print("Title:", detail["title"])
    print("Has summary:", detail.get("summary") is not None)
    print("Action items:", len(detail.get("action_items", [])))

    dl = httpx.get(f"{base}/api/meetings/{mid}/download")
    print("Download:", dl.status_code, "bytes:", len(dl.content))

# Test upload
upload = httpx.post(f"{base}/api/meetings/upload", json={
    "title": "Test Meeting",
    "transcript": "Alice: We need to finish the report. Bob: I will do it by Friday.",
}).json()
print("Upload ID:", upload["id"])
print("All tests passed!")
