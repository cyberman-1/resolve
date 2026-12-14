# Resolve

Private Meeting Decisions & Action Tracker

Turn meeting transcripts into summaries, decisions and assigned work. Resolve runs as a single-user FastAPI application with local SQLite storage, Ollama analysis and a zero-build browser interface. Fraunces, Geist and Geist Mono are bundled with their [open font licenses](frontend/assets/fonts/LICENSES.md).

## Run locally

Use Python 3.10+ and a single Uvicorn worker. From the project root on macOS or Linux run

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python seed_data.py   # optional, only seeds an empty database
uvicorn backend.main:app
```

On Windows use `py -m venv .venv` and `.venv\Scripts\Activate.ps1` in PowerShell. Open [Resolve](http://127.0.0.1:8000) or go straight to the [workspace](http://127.0.0.1:8000/app). Check [health](http://127.0.0.1:8000/health) or inspect [API metadata](http://127.0.0.1:8000/openapi.json).

For local analysis start Ollama and install a model with `ollama pull mistral`, or set `OLLAMA_MODEL` to an installed tag from `ollama list` before starting Uvicorn. Saving, browsing, exporting existing reports and tracking tasks work without inference.

## Docker / Client Deployment

Use Docker with Compose v2 supporting optional env files, and run Ollama on the host.
From the project root, pull the model and create the settings file on first setup.

```sh
ollama pull mistral
cp .env.example .env
```

Compose defaults to a new `database/resolve.db`. To reuse an existing
`database/agentic_meetings.db`, stop native Resolve, back up the file and set
`RESOLVE_DB=/app/database/agentic_meetings.db` in `.env` before starting.

```sh
docker compose up -d --build
```

Open [Resolve](http://127.0.0.1:8000/) or check [health](http://127.0.0.1:8000/health).
The published port is loopback-only. Parsed transcripts and reports persist in
`./database` mounted at `/app/database`. The `./uploads` mount at `/app/uploads`
is reserved. Original files are not retained. On Linux, ensure the container user
(UID 1000) can write to both folders and the selected SQLite file.

Stop with `docker compose down`. To update, stop, back up the database, update
the source and rerun `docker compose up -d --build`.

**Cannot reach Ollama?** Check `ollama list` on the host and match `OLLAMA_MODEL`.
Resolve treats `host.docker.internal` as remote and asks before sending a transcript.
If Ollama listens only on loopback, restrict port 11434 to trusted clients with
the host firewall before restarting Ollama with `OLLAMA_HOST=0.0.0.0`.

## Working in Resolve

- **Dashboard** lists open tasks across all meetings. Filter by owner or deadline, check off an action, or undo a change.
- **Upload** accepts UTF-8 TXT, VTT and SRT files up to 2 MB, or pasted text. Use Save only or Save & Analyze. Text duration assumes 140 words per minute. Subtitle duration uses the final cue end.
- **Analyze** shows Reader, Analyst and Tracker progress. Each stage processes all chunks. Review inferred dates and assignments against the transcript. Running again updates the summary and decisions and keeps previous work. A different title or owner can produce another task.
- **Meetings** filters and sorts the archive. Open a meeting to search its transcript, filter actions or export Markdown, text or CSV. Deleting a meeting removes its analysis and tasks.
- **Settings** offers light, dark and system appearance and reports the configured provider and webhook status.
- Press **Cmd/Ctrl K** or **/** to find meetings, decisions and actions. Use arrows and Enter to open a result, Escape to dismiss, and Cmd/Ctrl Enter to save and analyze in the editor.

## Privacy and configuration

Keep the server on loopback. Resolve has no account layer or encryption at rest. Anyone with access to the database or local API can read the archive. The app loads scripts, fonts, icons and styles from its own origin. It uses local storage for display preferences only.

| Environment variable | Behavior |
| --- | --- |
| `RESOLVE_DB` | SQLite file path. New installations use `database/resolve.db`. Existing installations keep their original database path. |
| `OLLAMA_MODEL` | Defaults to `mistral`. Choose a local model with JSON support. |
| `OLLAMA_BASE_URL` | Defaults to `http://localhost:11434`. A remote Ollama-compatible endpoint receives status checks and, after confirmation, transcript content. Use a trusted HTTPS service. |
| `WEBHOOK_URL` | Disabled by default. Configure a trusted HTTPS receiver or HTTP loopback address. Webhook shows the destination host and report preview before delivery. No raw transcript or subtitle cues are included. |

Use an offline local model for private meetings. Remote models or manually sending a webhook can disclose meeting content. Review reports before sharing. Back up the SQLite file with the server stopped before upgrades. **`python seed_data.py --force` erases meetings and tasks in the selected database.** Use a disposable `RESOLVE_DB` for demos.

## Tests

```sh
python -m pip install pytest
python -m pytest -q
```

The suite uses temporary databases and mocked inference and webhook delivery. See [implementation notes](docs/PROJECT_DOCUMENTATION.md) for the route map and data lifecycle.
