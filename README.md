# MeetMind — Agentic AI Meeting Management System

A **local student mini project** that turns meeting **transcript text** into structured intelligence — summaries, key decisions, and action items — using a **3-agent AI pipeline** powered by **Ollama (Mistral)**.

> **Text only.** Paste or upload `.txt` transcripts. No audio, no Whisper, no speech recognition.

---

## Table of Contents

1. [What This App Does](#what-this-app-does)
2. [How the Application Works](#how-the-application-works)
3. [User Guide](#user-guide)
4. [AI Agent Pipeline](#ai-agent-pipeline)
5. [Tech Stack](#tech-stack)
6. [Project Structure](#project-structure)
7. [Setup Instructions](#setup-instructions)
8. [Database Schema](#database-schema)
9. [API Reference](#api-reference)
10. [Troubleshooting](#troubleshooting)

---

## What This App Does

| Problem | Solution |
|---------|----------|
| Long meeting transcripts are hard to review | AI generates a concise summary |
| Decisions get lost in notes | Key decisions are extracted and listed |
| Action items are forgotten | Tasks, assignees, and deadlines are identified automatically |
| No central record | All meetings are stored and searchable in history |
| Need to share results | Download a formatted `.txt` intelligence report |

### App Modules

| Page | What you do |
|------|-------------|
| **Dashboard** | See stats, recent meetings, pending analysis, overdue actions |
| **Upload** | Paste transcript text or upload a `.txt` file |
| **AI Analyze** | Run the 3-agent pipeline on a saved transcript |
| **History** | Browse, search, filter, view, and download past meetings |

---

## How the Application Works

### High-Level Architecture

```
┌──────────────┐       HTTP/REST        ┌──────────────┐       SQL        ┌──────────────┐
│   Browser    │ ◄──────────────────► │   FastAPI    │ ◄──────────────► │    SQLite    │
│  (MeetMind   │                      │   Backend    │                  │   Database   │
│   Frontend)  │                      └──────┬───────┘                  └──────────────┘
└──────────────┘                             │
                                             │ HTTP (localhost:11434)
                                             ▼
                                      ┌──────────────┐
                                      │    Ollama    │
                                      │   (Mistral)  │
                                      └──────────────┘
```

### End-to-End Flow

```
 STEP 1 — UPLOAD
 User pastes or uploads meeting transcript (.txt)
        │
        ▼
 FastAPI saves to `meetings` table (title, transcript, date, word count)
        │
 STEP 2 — ANALYZE (optional: "Upload & Analyze" does both at once)
 User clicks "Run Agents" on the AI Analyze page
        │
        ▼
 Backend calls Ollama 3 times (Reader → Analyst → Tracker agents)
        │
        ▼
 Results saved to `summaries` and `action_items` tables
        │
 STEP 3 — REVIEW
 User views results on Dashboard, AI Analyze, or History pages
        │
 STEP 4 — EXPORT
 User downloads a formatted .txt intelligence report
```

### What Happens on Upload

1. User enters a **meeting title**, optional **date**, and **transcript text** (or selects a `.txt` file).
2. Frontend sends a `POST` request to `/api/meetings/upload` or `/api/meetings/upload-file`.
3. Backend validates the input (minimum 10 characters, `.txt` only for files).
4. A new row is inserted into the **`meetings`** table with:
   - `title`, `transcript`, `meeting_date`
   - `word_count` (calculated automatically)
5. The meeting appears in **History** with status **Pending** (not yet analyzed).

### What Happens During AI Analysis

1. User selects a meeting and clicks **Run Agents**.
2. Backend loads the transcript from the database.
3. The **3-agent pipeline** runs sequentially (see [AI Agent Pipeline](#ai-agent-pipeline)).
4. Previous analysis (if any) is deleted and replaced with fresh results.
5. Results are saved:
   - **`summaries`** table — summary text + key decisions (JSON)
   - **`action_items`** table — one row per task with assignee and deadline
   - **`meetings.participants`** — comma-separated names from Reader Agent
6. Frontend displays the agent steps, summary, decisions, and action items.

### What Happens on Download

1. User clicks **Download Report** on a meeting that has been analyzed.
2. Backend reads meeting, summary, and action items from SQLite.
3. A formatted plain-text report is generated and sent as a file download.

---

## User Guide

### First-Time Setup

```powershell
# 1. Open project folder
cd "Meeting Management & Action Tracking System"

# 2. Create and activate virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1

# 3. Install dependencies
pip install -r requirements.txt

# 4. Make sure Ollama is running with Mistral
ollama pull mistral

# 5. (Optional) Load sample data
python seed_data.py --force

# 6. Start the server
uvicorn backend.main:app --reload
```

Open **http://localhost:8000** in your browser.

---

### Walkthrough: Analyze Your First Meeting

#### Option A — Paste Text

1. Go to **Upload** in the sidebar.
2. On the **Paste Text** tab, enter:
   - **Title:** `Weekly Team Standup`
   - **Date:** today's date
   - **Transcript:** paste your meeting notes
3. Click **Upload & Analyze** to save and run AI in one step.

   *Or click **Upload** to save only, then go to **AI Analyze** later.*

#### Option B — Upload a File

1. Go to **Upload** → **Upload File** tab.
2. Enter a title and drag a `.txt` file into the drop zone.
3. Click **Upload & Analyze**.

#### Review Results

1. Go to **AI Analyze** to see the 3-agent pipeline output.
2. Go to **History** to browse all meetings.
3. Click any meeting card to open the detail view with tabs:
   - **Analysis** — summary and key decisions
   - **Action Items** — tasks with assignees and deadlines (click to mark complete)
   - **Transcript** — original text
4. Click **Download Report** to save a `.txt` file.

---

### Dashboard Overview

The dashboard shows:

- **Total Meetings** — all uploaded transcripts
- **AI Analyzed** — meetings with completed AI analysis
- **Pending Analysis** — uploaded but not yet analyzed
- **Action Items** — total tasks extracted across all meetings
- **Completed / Overdue** — action item tracking stats

---

## AI Agent Pipeline

MeetMind uses **three specialized AI agents** that run in sequence. Each agent has a focused job, which produces better results than a single generic prompt.

```
 Transcript
     │
     ▼
┌─────────────────┐
│  Reader Agent   │  Identifies participants and meeting context
└────────┬────────┘
         ▼
┌─────────────────┐
│  Analyst Agent  │  Writes summary and extracts key decisions
└────────┬────────┘
         ▼
┌─────────────────┐
│  Tracker Agent  │  Finds action items, assignees, and deadlines
└────────┬────────┘
         ▼
   Saved to DB
```

| Agent | Input | Output |
|-------|-------|--------|
| **Reader** | Transcript | Participant names, meeting context |
| **Analyst** | Transcript + context | Summary paragraph, list of key decisions |
| **Tracker** | Transcript + participants | Action items with assignee and due date |

All agents call **Ollama Mistral** locally at `http://localhost:11434`. No data leaves your machine.

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Backend | Python 3.10+, FastAPI | REST API server |
| ORM | SQLAlchemy | Database models and queries |
| Validation | Pydantic | Request/response schemas |
| Database | SQLite | Local file-based storage |
| Frontend | HTML, CSS, Bootstrap 5 | User interface |
| JavaScript | Vanilla JS (no React) | Frontend logic |
| AI | Ollama + Mistral | Local LLM for transcript analysis |
| HTTP Client | httpx | Calls Ollama API from Python |

### What Is NOT Used (by design)

- No Docker, Kubernetes, or cloud deployment
- No Redis, RabbitMQ, or microservices
- No authentication or login
- No audio processing or Whisper
- No LangChain / CrewAI (kept simple for learning)

---

## Project Structure

```
MeetMind/
├── backend/
│   ├── main.py                 # FastAPI app entry point
│   ├── config.py               # Settings (DB path, Ollama model)
│   ├── database.py             # SQLite connection + migrations
│   ├── models.py               # Meeting, Summary, ActionItem tables
│   ├── schemas.py              # Pydantic request/response models
│   ├── routers/
│   │   ├── meetings.py         # Upload, history, download, actions
│   │   ├── ai.py               # AI agent pipeline endpoint
│   │   └── dashboard.py        # Dashboard statistics
│   └── services/
│       └── ai_service.py         # 3-agent Ollama integration
├── frontend/
│   ├── index.html              # Single-page app (MeetMind UI)
│   ├── css/style.css           # Custom styles
│   └── js/
│       ├── api.js              # HTTP calls to backend
│       ├── app.js              # Navigation, helpers, detail modal
│       ├── dashboard.js        # Dashboard page logic
│       ├── upload.js           # Upload page logic
│       ├── analyze.js          # AI Analyze page logic
│       └── history.js          # History page logic
├── database/
│   └── agentic_meetings.db     # SQLite database (auto-created)
├── uploads/                    # Reserved for future file storage
├── docs/
│   └── PROJECT_DOCUMENTATION.md
├── seed_data.py                # Sample meetings seeder
├── reset_db.py                 # Drop and recreate all tables
├── requirements.txt
└── README.md
```

---

## Setup Instructions

### Prerequisites

| Requirement | Notes |
|-------------|-------|
| Python 3.10+ | [python.org](https://www.python.org/downloads/) |
| Ollama | [ollama.com](https://ollama.com) — must be running locally |
| Mistral model | `ollama pull mistral` |

### Install and Run

**Windows (PowerShell):**

```powershell
cd "Meeting Management & Action Tracking System"
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python seed_data.py --force
uvicorn backend.main:app --reload
```

**macOS / Linux:**

```bash
cd "Meeting Management & Action Tracking System"
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python seed_data.py --force
uvicorn backend.main:app --reload
```

### URLs

| URL | Description |
|-----|-------------|
| http://localhost:8000 | Web application |
| http://localhost:8000/docs | Interactive API docs (Swagger) |
| http://localhost:8000/health | Health check |

### Useful Commands

```powershell
python seed_data.py              # Seed only if database is empty
python seed_data.py --force      # Clear and reseed sample data
python reset_db.py               # Drop all tables and recreate
```

### Change AI Model

Default is `mistral`. To use a different model:

```powershell
$env:OLLAMA_MODEL = "llama3.2"
uvicorn backend.main:app --reload
```

---

## Database Schema

### `meetings`

| Column | Type | Description |
|--------|------|-----------|
| id | INTEGER | Primary key |
| title | VARCHAR(200) | Meeting title |
| transcript | TEXT | Full transcript text |
| participants | TEXT | Comma-separated names (from AI) |
| word_count | INTEGER | Auto-calculated word count |
| meeting_date | DATE | Date of the meeting |
| created_at | DATETIME | Upload timestamp |

### `summaries`

| Column | Type | Description |
|--------|------|-----------|
| id | INTEGER | Primary key |
| meeting_id | INTEGER | FK → meetings (one per meeting) |
| summary_text | TEXT | AI-generated summary |
| key_decisions | TEXT | JSON array of decisions |
| created_at | DATETIME | Analysis timestamp |

### `action_items`

| Column | Type | Description |
|--------|------|-----------|
| id | INTEGER | Primary key |
| meeting_id | INTEGER | FK → meetings |
| title | VARCHAR(300) | Task description |
| assignee | VARCHAR(100) | Assigned person |
| due_date | DATE | Deadline (nullable) |
| status | VARCHAR(20) | `pending` or `completed` |
| created_at | DATETIME | Creation timestamp |

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Server health check |
| GET | `/api/dashboard/stats` | Dashboard statistics |
| POST | `/api/meetings/upload` | Upload transcript (JSON body) |
| POST | `/api/meetings/upload-file` | Upload `.txt` file (multipart) |
| GET | `/api/meetings/history` | List meetings (`?search=&status=`) |
| GET | `/api/meetings/{id}` | Full meeting details |
| GET | `/api/meetings/{id}/download` | Download `.txt` report |
| DELETE | `/api/meetings/{id}` | Delete meeting |
| PATCH | `/api/meetings/actions/{id}/status` | Toggle action item complete |
| GET | `/api/ai/status` | Check Ollama connection |
| POST | `/api/ai/generate/{id}` | Run 3-agent AI pipeline |

### Example: Upload Transcript

```bash
curl -X POST http://localhost:8000/api/meetings/upload \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Team Standup",
    "transcript": "Alice: Lets review the sprint. Bob: I will send the report by Friday.",
    "meeting_date": "2026-03-07"
  }'
```

### Example: Run AI Analysis

```bash
curl -X POST http://localhost:8000/api/ai/generate/1
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `WinError 10013` — port in use | Stop other servers or use `--port 8001` |
| `Cannot connect to Ollama` | Start Ollama app; verify at http://localhost:11434 |
| `Model not found` | Run `ollama pull mistral` |
| AI analysis is slow | Normal for local LLM; 30–90 seconds per meeting |
| Database schema errors | Run `python reset_db.py` then `python seed_data.py --force` |
| Empty history after upgrade | Run `python seed_data.py --force` |
| Sidebar shows "Ollama offline" | Ensure Ollama is running before starting the app |

---

## Student Project Notes

This project is designed for a **1–2 week student mini project**:

- Single-user, local-only application
- Monolithic architecture (one FastAPI app, one SQLite file)
- Beginner-friendly code with comments in every module
- Each feature works independently
- AI is optional — upload and history work without Ollama

---

## License

Educational use only.
