# Family Legacy Platform

A modern, interactive digital archive for the Burris family — built to feel like a social platform, not a genealogy website.

![Stack](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61DAFB?style=flat-square&logo=react)
![Stack](https://img.shields.io/badge/Backend-Python%20%2B%20FastAPI-009688?style=flat-square&logo=fastapi)
![Stack](https://img.shields.io/badge/Database-SQLite-003B57?style=flat-square&logo=sqlite)

---

## Overview

Most family tree tools feel like government archives. This project is the opposite — a living digital platform inspired by the experience of Spotify, Notion, and modern social dashboards. It's designed to preserve family history in a way that younger generations actually want to use.

This is also a deliberate Python portfolio project. The backend powers real functionality — not just a data pass-through.

---

## Stack

| Layer     | Tech                          |
|-----------|-------------------------------|
| Frontend  | React, Vite, React Router, Lucide React |
| Backend   | Python, FastAPI, Uvicorn      |
| Database  | SQLite (PostgreSQL-ready)     |
| Styling   | Custom CSS (Inter, purple accent) |

---

## Features

### Pages

| Route | Page | Description |
|-------|------|-------------|
| `/` | Home | Dashboard with hero, memory cards, birthday list, stats |
| `/members` | Members | Filterable member grid by generation |
| `/members/:id` | Member Detail | Full profile with family connections and relationship finder |
| `/memories` | Memories | Social-style feed with like toggle and category badges |
| `/tree` | Family Tree | Visual tree grouped by generation with connectors |
| `/timeline` | Timeline | Chronological events (births + memories) grouped by decade |
| `/gallery` | Gallery | Photo grid with category filter and lightbox |
| `/documents` | Documents | Family vault — recipes, legal docs, history, education |
| `/fun-facts` | Fun Facts | Auto-computed family stats + achievements section |
| `/settings` | Settings | Identity, notifications, data export, about |

### Python Relationship Engine

The standout backend feature. Given two family member IDs, the engine calculates their exact relationship:

```
GET /api/relationship?from_id=4&to_id=1
→ { "relationship": "Austin is Robert's grandson", "path": ["Austin", "Darnell", "Robert"] }
```

Algorithm:
- BFS upward from each person to map all ancestors and depths
- If one is a direct ancestor of the other → linear relationship (father, grandfather, great-grandmother, etc.)
- Otherwise → finds the Lowest Common Ancestor and computes lateral terms (sibling, uncle, aunt, cousin, etc.)
- Handles: spouse, parent/child, grandparent/grandchild, great-grandparent, sibling, uncle/aunt, nephew/niece, first cousin

The relationship finder is surfaced on every Member Detail page — select any family member from the dropdown, hit Calculate.

### API Endpoints

```
GET /api/members              All family members
GET /api/members/:id          Single member
GET /api/members/:id/relatives Direct family connections
GET /api/memories             All memories
GET /api/stats                Dashboard stats
GET /api/relationship         Computed relationship between two members
GET /api/timeline             Merged birth + memory events sorted chronologically
GET /api/gallery              Photo library
GET /api/documents            Document vault
GET /api/fun-facts            Auto-generated family stats from DB
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- Python 3.9+

### Backend

```bash
cd server
python -m venv venv
source venv/bin/activate       # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

The server starts at `http://localhost:8000`. The SQLite database is created and seeded automatically on first run.

### Frontend

```bash
cd client
npm install
npm run dev
```

The app runs at `http://localhost:5173`.

---

## Project Structure

```
family-legacy/
├── client/                   React + Vite frontend
│   └── src/
│       ├── components/
│       │   └── Layout.jsx    Sidebar + topbar shell
│       ├── pages/
│       │   ├── Home.jsx
│       │   ├── Members.jsx
│       │   ├── MemberDetail.jsx
│       │   ├── Memories.jsx
│       │   ├── FamilyTree.jsx
│       │   ├── Timeline.jsx
│       │   ├── Gallery.jsx
│       │   ├── Documents.jsx
│       │   ├── FunFacts.jsx
│       │   └── Settings.jsx
│       ├── App.jsx           Router config
│       └── index.css         Global styles
│
└── server/                   Python + FastAPI backend
    ├── main.py               API routes
    ├── database.py           SQLite setup, migrations, seed data
    ├── engine.py             Relationship engine (BFS graph traversal)
    └── requirements.txt
```

---

## Roadmap

- [ ] Authentication (Supabase or JWT)
- [ ] Photo uploads (S3 or local storage)
- [ ] AI-powered family story generator
- [ ] Interactive SVG family tree
- [ ] Member self-registration and profiles
- [ ] PostgreSQL migration
- [ ] Cloud deployment (Render / Vercel)
- [ ] Mobile app

---

## Design Direction

The design is intentionally **not** Ancestry.com. The inspiration is:

- Spotify — dark elegance, bold typography
- Notion — clean layout, functional hierarchy
- Modern SaaS dashboards — rounded cards, whitespace, purposeful color

**Design tokens:** White background · Black type · Purple accent (`#6733c4`) · Inter typeface · 22–24px border-radius

---

Built by Austin Burris
