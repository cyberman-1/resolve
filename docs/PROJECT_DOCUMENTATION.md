# Resolve implementation notes

Private Meeting Decisions & Action Tracker

## Architecture

FastAPI serves the HTML shell and local assets. Native ES modules handle hash navigation, shared action rows, palette search and theme preferences. SQLite owns meetings, optional subtitle cues, summaries, action items and analysis job state. Startup creates missing tables and adds missing archive columns.

## API

All paths below use the `/api` prefix.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /meetings/upload | Save title, transcript and optional meeting_date |
| POST | /meetings/upload-file | Save a multipart title, file and optional meeting_date |
| GET | /meetings/history | Filter by title search or status |
| GET, DELETE | /meetings/{id} | Retrieve or remove a meeting |
| PATCH | /meetings/actions/{id}/status | Set status using the pending or completed query value. Omitting status toggles it. |
| GET | /dashboard/stats, /dashboard/actions | Totals and global task rows |
| GET | /dashboard/search?q= | Grouped meeting, decision and task matches |
| GET | /ai/status | Model availability and configured destination hosts |
| POST | /ai/jobs/{id} | Start analysis. Remote servers require allow_remote=true. |
| GET | /ai/jobs | Read queued, running, failed and complete states |
| POST | /ai/generate/{id} | Synchronous compatibility route |
| GET | /meetings/{id}/download?format=md | Export md, csv or txt |
| POST | /meetings/{id}/webhook | Send report to the operator-configured receiver |

## Processing

The Reader identifies speakers and context. The Analyst extracts summaries and decisions. The Tracker extracts owned work. All stages process chunks of up to 3,000 characters, preferring whole lines and then words. Summaries are joined in order. Deduplication normalizes whitespace, case and trailing sentence punctuation. Action identity uses the title and owner. Unmatched prior tasks remain intact.

Use one server process. A worker lock serializes local model runs. Progress survives a page reload. Jobs interrupted by server restart are marked failed for manual retry. Results are saved together after successful analysis. Failed analysis leaves the previous report available.

The UI uses same-origin requests. CORS allows only localhost and IPv4 loopback on port 8000 for cross-origin requests. Production multi-user hosting would require authentication, authorization and operational changes.
