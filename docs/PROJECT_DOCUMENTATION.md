# Agentic AI Meeting Management System - Documentation

## 1. Introduction

A local student project that accepts **meeting transcript text** and uses an **agentic AI** (Ollama) to automatically extract structured meeting intelligence.

**Input:** Plain text transcript (paste or .txt file upload)
**No audio processing.** No Whisper. No speech recognition.

## 2. System Modules

### Module 1: Upload Transcript
- Paste transcript text directly
- Upload a `.txt` file
- Saves to `meetings` table

### Module 2: Generate Summary
- Select a meeting from the list
- Click "Run AI Agent"
- Ollama analyzes transcript in one structured pass
- Saves to `summaries` and `action_items` tables

### Module 3: Meeting History
- Lists all uploaded meetings
- Shows summary status (Generated / Pending)
- View full details in modal

### Module 4: Download Summary
- Downloads a formatted `.txt` report
- Includes: summary, key decisions, action items with assignees and deadlines

## 3. Database Schema

### meetings
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| title | VARCHAR(200) | Meeting title |
| transcript | TEXT | Raw transcript text |
| meeting_date | DATE | Meeting date |
| created_at | DATETIME | Upload timestamp |

### summaries
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| meeting_id | INTEGER | FK to meetings (unique) |
| summary_text | TEXT | AI-generated summary |
| key_decisions | TEXT | JSON array of decisions |
| created_at | DATETIME | Generation timestamp |

### action_items
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| meeting_id | INTEGER | FK to meetings |
| title | VARCHAR(300) | Task description |
| assignee | VARCHAR(100) | Assigned person |
| due_date | DATE | Deadline |
| created_at | DATETIME | Creation timestamp |

## 4. Agentic AI Flow

The AI service (`backend/services/ai_service.py`) sends one structured prompt to Ollama:

```
Input:  Meeting title + transcript text
Output: JSON with summary, key_decisions[], action_items[]
```

Each action item includes:
- `title` - task description
- `assignee` - assigned person
- `due_date` - deadline (YYYY-MM-DD or null)

## 5. Architecture

```
Browser (Bootstrap + JS)
        | HTTP
        v
FastAPI Backend
        | SQL
        v
SQLite Database
        | HTTP
        v
Ollama (Local LLM)
```

## 6. What Is NOT Included

- Audio upload or speech-to-text
- Calendar integration
- Email notifications
- Microsoft Teams / Zoom integration
- User authentication
- Cloud deployment
