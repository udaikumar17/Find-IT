# FindIt AI — Intelligent Campus Lost & Found Platform

**FindIt AI** is a full-stack, multi-agent AI Lost & Found platform built for universities and large campuses. Instead of relying on manual scrolling through public boards, FindIt AI automates item analysis, semantic matching, spatio-temporal proximity scoring, private ownership verification, notifications, and recovery handover coordination.

---

## Core Features

- **Role-Based Access Control**: Student and Administrator roles backed by JWT authentication and `bcrypt` password hashing.
- **Lost & Found Reporting**: Dedicated forms with MIME-type/size-validated image uploads (`multer` + `sharp` compression stored outside the Git repository) and confidential verification fields.
- **7-Agent AI Architecture**: Modular Node.js agents coordinated by a central `OrchestratorAgent` with persistent `AgentLog` audit trails.
- **Google Gemini Multimodal Integration**: Analyzes item images and descriptions using structured JSON outputs via `@google/genai` (`gemini-2.5-flash`), with SHA-256 `ImageAnalysisCache` deduplication and a clearly labeled **Simulated Demo AI** fallback when `GEMINI_API_KEY` is unavailable.
- **Privacy-First Ownership Verification**: Never exposes `privateCharacteristics`, `privateVerificationFacts`, or expected verification answers to claimants or public listings. Masks long ID numbers in public listings, rate-limits verification attempts (max 3 automated attempts), and escalates uncertain claims to Administrators.
- **13-Stage Visual Workflow Tracker & AI Match Center**: Side-by-side confidence breakdowns (Image 40%, Description 30%, Location 15%, Time 15%), in-app Notification Center, and Admin Governance Dashboard.

---

## Technology Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router, Axios, Lucide React
- **Backend**: Node.js, Express.js, Supabase (`@supabase/supabase-js` PostgreSQL), JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `sharp`, `helmet`, `express-rate-limit`
- **Google Services**: Google Gemini API (`@google/genai`) for multimodal image analysis, image-to-image comparison, semantic NLU, and private verification question generation/evaluation
- **Testing**: Vitest, Supertest

---

## Multi-Agent AI Architecture

Each agent lives in its own module under `server/agents/`:

1. **`orchestratorAgent.js`** — Central coordinator that receives new lost/found reports, runs the 13-step pipeline, records `AgentLog` entries, persists `Match` records, and coordinates claim verification and handover.
2. **`visionAgent.js`** — Uses Gemini multimodal API (or simulated fallback) with SHA-256 `ImageAnalysisCache` to extract visual attributes and compare lost vs. found photos.
3. **`descriptionAgent.js`** — Performs semantic natural language matching (recognizing paraphrases such as *"Black backpack with a small red keychain"* vs. *"Dark black college bag with a red accessory attached"*).
4. **`contextAgent.js`** — Evaluates campus zone/location distance and timestamp plausibility.
5. **`matchingAgent.js`** — Computes weighted confidence scores:
   - **Image similarity**: `40%`
   - **Description similarity**: `30%`
   - **Location similarity**: `15%`
   - **Time similarity**: `15%`
   - Thresholds: `80–100` Strong Match, `60–79` Possible Match, `<60` Low-Confidence Match (clearly incompatible pairs eliminated).
6. **`verificationAgent.js`** — Generates private ownership questions from hidden owner/finder facts (never asking for passwords/OTPs and never leaking expected answers) and evaluates answers (`verified`, `uncertain` -> Admin escalation, or `failed`).
7. **`notificationAgent.js`** — Sends safe, non-sensitive in-app notifications for match alerts, verification states, and recovery completion.

---

## Setup & Local Run Instructions

### 1. Prerequisites
- Node.js `v20+` (tested on `v24.18.0`)
- A **Supabase** project (PostgreSQL). Run [`server/supabase/schema.sql`](server/supabase/schema.sql) in the Supabase SQL Editor to create tables and indexes. If Supabase credentials are omitted in dev/demo mode, `ALLOW_MEMORY_DB_FALLBACK=true` starts an automatic in-memory relational demo store.

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the repository root and configure values:

```bash
cp .env.example .env
```

Key variables:
- `PORT=5000`
- `SUPABASE_URL=https://your-project-ref.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>` *(backend-only; leave blank for local in-memory demo mode)*
- `JWT_SECRET=<your-strong-secret>`
- `GEMINI_API_KEY=<your-google-gemini-api-key>` *(optional — leave blank to run in clearly labeled Simulated Demo AI mode)*
- `UPLOAD_DIR=` *(defaults to OS temp directory outside the Git repository)*

### 3. Install Dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 4. Seed Demo Data & Start Application

```bash
# Terminal 1: Start Backend (auto-seeds demo data if database is empty)
npm run dev:server

# Terminal 2: Start Frontend (Vite dev server with /api proxy)
npm run dev:client
```

Open `http://localhost:5173`.

### Demo Accounts (Seeded Automatically)
- **Student A (Lost Backpack Owner)**: `aarav.sharma@campus.edu` / `Password123!`
- **Student B (Backpack Finder)**: `maya.patel@campus.edu` / `Password123!`
- **Campus Administrator**: `admin@campus.edu` / `AdminPassword123!`

---

## Running Automated Tests

Run the unit and Supertest API integration test suite:

```bash
npm test
```

Test suites in `server/tests/`:
- `agents.test.js` — Vision Agent, Description Agent semantic equivalence, Context Agent proximity/timestamp scoring, Matching Agent 40/30/15/15 math & elimination, Verification Agent private Q&A generation & scoring.
- `api.test.js` — Registration, login, RBAC enforcement, validation & MIME rejection, SHA-256 image caching, privacy stripping of `privateCharacteristics` & masked IDs, end-to-end Lost -> Found -> Match -> Notification -> Verification -> Handover recovery workflow, and 3-attempt rate limiting.

---

## REST API Overview

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Lost Items**: `POST /api/lost`, `GET /api/lost`, `GET /api/lost/my-reports`, `GET /api/lost/:id`, `PUT /api/lost/:id`, `DELETE /api/lost/:id`
- **Found Items**: `POST /api/found`, `GET /api/found`, `GET /api/found/my-reports`, `GET /api/found/:id`
- **Matching**: `POST /api/matches/analyze/:reportId`, `GET /api/matches`, `GET /api/matches/my-matches`, `GET /api/matches/:id`, `PATCH /api/matches/:id/reject`
- **Claims**: `POST /api/claims`, `POST /api/claims/:id/verify`, `POST /api/claims/:id/recover`, `GET /api/claims/my-claims`, `GET /api/claims/:id`
- **Notifications**: `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- **Admin**: `GET /api/admin/dashboard`, `GET /api/admin/reports`, `GET /api/admin/claims`, `GET /api/admin/agent-logs`, `PATCH /api/admin/claims/:id/decision`, `PATCH /api/admin/reports/:type/:id/flag`

---

## Project Structure

```text
findit-ai/
  client/
    src/
      components/
      context/
      layouts/
      pages/
      services/
  server/
    agents/
    config/
    controllers/
    middleware/
    models/
    routes/
    services/
    tests/
    utils/
  .env.example
  .gitignore
  package.json
  README.md
```
