# StudyFlow — System to Manage Students' Learning Process

Diploma Thesis Project · Computer Science, Kielce University of Technology (Politechnika Świętokrzyska)  
**Author:** Paskalina Mashimba  
**Supervisor:** dr inż. Adam Krechowicz  
**Academic Year:** 2026/27

---

## Overview

**StudyFlow** is a full-stack web application that organizes university study materials into dedicated **course workspaces**, converts passive PDF lecture notes into **structured AI summaries and topic-tagged self-test quizzes**, tracks longitudinal **attempt history and weak topics**, calculates per-subject **mastery levels** (`Beginner`, `Medium`, `Expert`), and supports opt-in **peer quiz challenges and pair study sessions** — all while preserving lecturers' authorship and keeping student materials strictly private by default.

## Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite | Strictly typed, modular, responsive UI |
| Backend | Node.js + Express + TypeScript | Modular REST API, shared TypeScript types, OpenAPI 3.1 docs |
| Database | PostgreSQL 16 (`pg` pool) | Relational integrity, indexed foreign keys, JSONB analytics, cascade deletes |
| PDF Pipeline | `pdf-parse` + semantic sentence chunker | Magic-byte PDF validation, text extraction, overlapping chunking |
| AI Integration | Google Gemini API (`@google/genai`, `gemini-4-hydrogen`) + Zod JSON validation + single retry + local academic NLP fallback | Server-side API key only, resilient structured output, zero-cost offline fallback |
| Testing & Eval | Vitest + Supertest + Playwright + Empirical Benchmark Suite | Unit, PostgreSQL integration, live UI, and reproducible performance benchmarks |
| Deployment | Vercel (client) + Render Blueprint (`render.yaml`) + Docker Compose (local Postgres) | Free-tier cloud hosting & reproducible local development |

---

## Quick Start (Local Development)

### 1. Start PostgreSQL 16
```bash
docker compose up -d
```

### 2. Configure & Start Backend API
```bash
cd server
npm install
cp .env.example .env   # Optionally add GEMINI_API_KEY
npm run migrate
npm run seed           # Seeds demo student, peer, and admin accounts + CS courses
npm run dev            # http://localhost:4000 (OpenAPI spec at /api/docs)
```

### 3. Start Frontend Application
```bash
cd client
npm install
npm run dev            # http://localhost:5173
```

### Demo Accounts (Seeded)
- **Student:** `student@studyflow.edu` / `StudyFlow2026!`
- **Classmate Peer:** `peer@studyflow.edu` / `StudyFlow2026!`
- **Administrator:** `admin@studyflow.edu` / `AdminFlow2026!`

---

## Running Automated Tests & Empirical Benchmarks

```bash
# Unit + PostgreSQL integration tests (15 tests across 4 suites)
cd server && npm test

# Empirical evaluation benchmarks (PDF chunking, JSON retry resilience, API concurrency, weak-topic convergence)
cd server && npx tsx ../evaluation/run_experiments.ts
```

## Project Structure

```
studyflow-thesis/
├── server/          # Express + TypeScript REST API, PostgreSQL schema, AI pipeline, Vitest tests
├── client/          # React + TypeScript responsive web app (Vercel-ready)
├── evaluation/      # Reproducible experimental benchmarks + matplotlib chart generator
├── thesis/          # Full diploma thesis (DOCX, PDF, Markdown) + architecture diagrams + live screenshots
├── docker-compose.yml
└── render.yaml
```
