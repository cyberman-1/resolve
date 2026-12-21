# Resolve

Resolve uses a local Ollama model to extract decisions, tasks, owners and due dates from meeting transcripts. [Try the static demo](https://resolve-one-rust.vercel.app).

## Preview

![Resolve launch poster reading “Meetings end. Decisions stay.”](docs/resolve-launch-poster.png)

## What it does

- **Reader** identifies participants and context. **Analyst** drafts a summary and decisions. **Tracker** extracts tasks, owners and due dates.
- Open a suggested source line to check a decision or task against the transcript.
- Review flags point out missing owners and dates. You can edit the task before marking it done.
- Resolve stores transcripts, decisions and tasks in a local SQLite database.

## Quickstart

### Docker

Start Docker Desktop and run Ollama on the host. Disable Ollama’s cloud features. The default model is `mistral`.

```sh
ollama pull mistral
git clone https://github.com/cyberman-1/resolve.git
cd resolve
docker compose up -d --build
```

Open [Resolve](http://127.0.0.1:8000/app). Compose binds to `127.0.0.1:8000`, sets `OLLAMA_BASE_URL=http://host.docker.internal:11434` and stores the database in `./database/resolve.db`.

## Local Python

Use Python 3.10 or later on macOS or Linux. Start Ollama with `mistral` installed. Make sure port 8000 is free and run these commands from the repository root.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn backend.main:app --no-access-log
```

Open [Resolve](http://127.0.0.1:8000/app). The Python server connects to Ollama at `http://localhost:11434` by default.

## Exports & Privacy

Download plain text (TXT), Markdown (MD), CSV, JSON or iCalendar (ICS). CSV lists tasks. ICS includes unfinished tasks with due dates.

The browser sends transcripts to the local API, which calls Ollama on your machine. [Optional webhooks](SECURITY.md#verify-webhook-deliveries) send a report to a loopback receiver after you confirm delivery.

## Tests

Run the Python tests with the virtual environment active.

```sh
python -m pip install pytest
pytest -q
```

For browser tests, install Node.js and npm. Start a test server with a disposable database. The review test creates and removes its own sample meeting.

```sh
export RESOLVE_DB=/tmp/resolve-v3.db
python seed_data.py
uvicorn backend.main:app --host 127.0.0.1 --port 8712 --no-access-log
```

Open a second terminal at the repository root to install Playwright and run the Chromium tests.

```sh
npm install --prefix verification/tools --no-save --no-package-lock playwright@1.66.0 axe-core@4.14.1
verification/tools/node_modules/.bin/playwright install chromium
export NODE_PATH="$PWD/verification/tools/node_modules"
node tests/e2e/landing.cjs http://127.0.0.1:8712
node tests/e2e/review.cjs http://127.0.0.1:8712
node tests/e2e/workspace.cjs http://127.0.0.1:8712
```

The workspace test simulates a failed webhook delivery. One HTTP 502 per device is expected.

<details>
<summary>Recorded results on synthetic meetings</summary>

These counts compare titles from one run on each set. A matching title can still have the wrong owner. Both sets were seen during development. See the [scoring method](eval/METRICS.md).

| Recorded output | Meetings | Decisions matched / expected | Tasks matched / expected | Unsupported suggestions |
| --- | ---: | ---: | ---: | ---: |
| [Development](eval/results/dev.jsonl) | 14 | 9/9 | 13/13 | 11 |
| [Second set](eval/results/held.jsonl) | 6 | 2/4 | 3/6 | 9 |

</details>

## License

[MIT](LICENSE) · [Third-party notices](THIRD_PARTY.md)
