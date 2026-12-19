# Resolve

Resolve turns meeting transcripts into a searchable decision log and a list of actions you can check against the original conversation.

![Resolve launch poster with the words “Meetings end. Decisions stay.”](docs/resolve-launch-poster.png)

## Quickstart

Run either setup from the repository root. Open [Resolve](http://127.0.0.1:8000) and choose **Open sample meeting** to try a reviewed example without a model.

### Docker and local Ollama

Use Docker Compose with support for optional environment files.

```sh
docker compose up -d --build
```

Compose binds to loopback and stores the database in `./database/resolve.db`. On Linux, the container user (UID 1000) needs write access to that directory.

For analysis, start Ollama on the host and install Mistral or select another installed model in Settings. The container connects through `host.docker.internal`. Disable cloud features in Ollama.

### Local Python

On macOS or Linux, use Python 3.10 or later and run one Uvicorn worker.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn backend.main:app --no-access-log
```

The native server uses an existing `database/agentic_meetings.db` if present. Set `RESOLVE_DB` to choose a different SQLite file. Stop the server before backing it up.

## How it works

Paste a transcript or import TXT, MD, DOCX, VTT or SRT. Resolve saves the parsed text in SQLite. Analysis runs through local Ollama.

1. **Reader** identifies speakers and meeting context.
2. **Analyst** drafts a summary and proposes decisions.
3. **Tracker** suggests actions, owners and due dates.

Open a source line to see what someone actually said. A review flag calls out issues such as a missing owner or an unclear date. Edit the suggestion and verify the source yourself. Unsupported suggestions stay separate from the decision log and task list.

Search across meetings with **Ctrl+K** or **⌘K**. You can filter open work by owner and date. Running analysis again replaces the summary and decisions, including edited decisions.

## Verified benchmarks

These are title matches from one recorded pass on synthetic meetings. Both sets were seen during development. The results cannot predict accuracy on your meetings.

| Recorded run | Meetings | Decisions matched / expected | Actions matched / expected | Unsupported suggestions |
| --- | ---: | ---: | ---: | ---: |
| [Development output](eval/results/dev.jsonl) · [reference](eval/dev.json) | 14 | 9/9 | 13/13 | 11 |
| [Second set output](eval/results/held.jsonl) · [reference](eval/held.json) | 6 | 2/4 | 3/6 | 9 |

A title can match even when the owner is wrong. See the [scoring method and reproduction steps](eval/METRICS.md).

## Exports & privacy

Download plain text (TXT), Markdown (MD), CSV, JSON or iCalendar (ICS). CSV lists actions. ICS includes open actions with due dates.

Keep the app on loopback. It has no login or built-in disk encryption. Reports can contain source quotes. Optional webhooks send reports to a local receiver after confirmation. See [Security](SECURITY.md) for storage and webhook details.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY.md) · [Browser tests](tests/e2e/README.md)
