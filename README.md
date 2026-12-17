# Resolve

Private Meeting Decisions & Action Tracker

Draft summaries, decisions and action items from transcripts. Check every suggestion against the original. Resolve runs as a single-user FastAPI application with local SQLite storage, Ollama analysis and a zero-build browser interface. Fraunces, Geist and Geist Mono are bundled with their [open font licenses](frontend/assets/fonts/LICENSES.md).

## Run locally

Use Python 3.14 (tested) and a single Uvicorn worker. From the project root on macOS or Linux run

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python seed_data.py   # optional, only seeds an empty database
uvicorn backend.main:app --no-access-log
```

Stop the server with Ctrl+C before continuing to Docker or tests. For an untested Windows setup use `py -m venv .venv` and `.venv\Scripts\Activate.ps1` in PowerShell. Open [Resolve](http://127.0.0.1:8000) or go straight to the [workspace](http://127.0.0.1:8000/app). Check [health](http://127.0.0.1:8000/health) or inspect [API metadata](http://127.0.0.1:8000/openapi.json).

For local analysis start Ollama and install a model with `ollama pull mistral`, or set `OLLAMA_MODEL` to an installed tag from `ollama list` before starting Uvicorn. Saving, browsing, exporting existing reports and tracking tasks work without inference.

## Docker / Client Deployment

<!-- Temporary launch film CTA: README.md · Docker and local Ollama -->

Use Docker with Compose v2 supporting optional env files, and run Ollama on the host.
From the project root, choose an installed local model and create the settings file only on first setup. If needed, install a model first with `ollama pull mistral`.

```sh
ollama list
cp -n .env.example .env
```

Set OLLAMA_MODEL in .env to the installed tag. Stop native Resolve before reusing port 8000, or set RESOLVE_PORT in .env to another free port and use that port in the links below. Unset any native RESOLVE_DB override in the shell first. Compose defaults to a new `database/resolve.db`. To reuse an existing
`database/agentic_meetings.db`, stop native Resolve, back up the file and set
`RESOLVE_DB=/app/database/agentic_meetings.db` in `.env` before starting.

```sh
docker compose up -d --build
```

Open [Resolve](http://127.0.0.1:8000/) or check [health](http://127.0.0.1:8000/health).
The published port is loopback-only. Parsed transcripts and reports persist in
`./database` mounted at `/app/database`. Original files are not retained. On Linux, ensure the container user
(UID 1000) can write to the database folder and the selected SQLite file.

Stop with `docker compose down`. Even with -v this retains the bind-mounted SQLite file. There is no erase-all command. For a disposable install, after stopping all writers, remove only its own database file and any same-name -wal, -shm and -journal companions. This cannot securely erase backups, downloads or disk remnants. To update, stop, back up the database, update
the source and rerun `docker compose up -d --build`.

**Cannot reach Ollama?** Check the local service and model with `ollama list`. Docker must be able to reach the host’s Ollama service. Avoid exposing Ollama to the LAN. Saving and reviewing work offline after setup. Initial builds and model downloads need access to the relevant packages unless cached.

## Working in Resolve 4.0

- Launch the landing example, show line 03 and drag the comparison slider. The example uses a reviewed brief. It does not run a model.
- Dashboard links the latest decisions to the originating meetings. Filter actions by owner and deadline, complete an item and undo with the toast. In an empty archive choose Open sample meeting for a reviewed example without a model.
- Drop one file or paste text. Import UTF-8 TXT, MD, VTT, SRT or DOCX main-body text up to 2 MB. The saved meeting keeps transcript text and subtitle cues, not the original file.
- Settings shows the database path, installed local model selector, appearance and diagnostics. Theme and model preference are saved in this browser. Reader, Analyst and Tracker run in sequence. Analyze shows the active stage, part number and up to three recent draft excerpts across navigation. Completed counts measure model requests, not time remaining. Cancel analysis discards drafts and preserves the last saved report. Queued jobs stop immediately. A running request stops on its next response frame or timeout. In long inputs the model sees repeated runs of eight short, unlabelled captions once. The viewer and source checks still use the original transcript. Repetition can carry meaning, so review the original before acting. A full rerun replaces decisions and summary, keeps actions and may add similar actions.
- New analyses check each proposed item against an explicit commitment on a single transcript line. The wording check keeps word order and ignores some articles and punctuation. It can reject paraphrases and translations. A single explicitly final choice or an unambiguous dated first-person promise can also supply a missing item. Unsupported candidates appear separately in the meeting and in JSON under `notes.unsupported`. They never enter the decision log, action list or calendar. Draft summaries, questions and risks are free text. Check them independently.
- A suggested source links to the original line. Automatic checks flag missing or conflicting owners and unclear or absent dates, using the meeting day as the reference. Older suggestions without a checked quote still need review. Use Edit or Needs review to correct wording, status, owner, deadline or source. Only saving a source by hand marks it verified. Unverified decisions default to proposed. An unflagged suggestion can be wrong and omitted work can go unnoticed. JSON and webhook reports may include verbatim source quotes.
- Press **Cmd/Ctrl K** for titles, decisions, actions and transcript text. Type New meeting, Toggle theme or Export .ics on an analyzed record. Use arrows, Enter and Escape. Press **?** for help and Cmd/Ctrl Enter in the upload editor to save and analyze.
- Download Markdown, TXT, CSV, JSON or ICS. Calendar events are all-day dates for open actions only. Clear filters before Print brief to include every action, then choose Save as PDF in your browser. Meeting options include Copy email recap and confirmed deletion.
- Configure the server with RESOLVE_DB, OLLAMA_MODEL (default mistral), OLLAMA_BASE_URL (loopback or the Docker host alias in Compose), WEBHOOK_URL and WEBHOOK_SECRET. Use a local-only model. See [Ollama’s local settings](https://docs.ollama.com/faq) for disabling cloud features.
- Optional webhook example for native Resolve — set `WEBHOOK_URL=http://127.0.0.1:9090/report` and a private `WEBHOOK_SECRET`. Implement a local POST receiver that validates `X-Resolve-Signature-V2`, timestamp and delivery ID as described in [security](SECURITY.md). Test in Settings with a synthetic event. Preview meeting reports before sending. Connection errors, 429 and server errors retry twice after 250 and 500 ms. Deduplicate successful delivery IDs. Settings shows the last 20 attempts until restart. Keep the receiver local, for example writing reports to a private issue inbox. Compose loopback points inside the container.
- Stop the server before copying or restoring your database. Keep it on an encrypted drive. No project license or public remote is configured. See [security](SECURITY.md), [changes](CHANGELOG.md) and [limitations](ROADMAP.md). Never use the seeder’s destructive force flag on a real archive.

## Tests

```sh
python -m pip install pytest
python -m pytest -q
```

The suite uses temporary databases and mocked inference and webhook delivery. See [implementation notes](docs/PROJECT_DOCUMENTATION.md) for the route map and data lifecycle.

See [browser verification](tests/e2e/README.md) for Playwright, axe and Lighthouse and [Line 03](film/README.md) for the launch film, capture instructions and render commands. Captures are generated separately.
