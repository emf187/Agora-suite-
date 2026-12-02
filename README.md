# Agora

A school portal for Nigerian universities. Each role gets its own interface:
students and lecturers on mobile/desktop, administrators on the web.

**Current status: Phase 1 — Foundation (auth, RBAC, schema, shells).**

| Phase | Module | Status |
|---|---|---|
| 1 | Foundation: schema, auth, RBAC, student/lecturer shells | ✅ built, tested |
| 2 | Document hosting + calendar | next |
| 3 | Attendance (full roll, QR + geofence, exports) | planned |
| 4 | Geolocator, meeting requests, private messaging | planned |
| 5 | Notifications + 6:30 AM digest | planned |
| 6 | Timetable upload + AI extraction | planned |
| 7 | Study companion (RAG) | planned |
| 8 | Class follow-up + lecturer insights | planned |
| 9 | Lecturer office suite + word processor | planned |

---

## What works today

- **PostgreSQL schema** for the entire product (28 tables), with pgvector,
  full-text search indexes, and constraints. Canonical SQL in
  `backend/db/migrations/0001_init.sql`.
- **FastAPI backend** with:
  - Separate student / lecturer / admin login portals (one JWT service, portal enforced).
  - Argon2id password hashing, 15-minute access tokens, rotating opaque refresh tokens
    with reuse detection and family revocation.
  - RBAC resolved from `roles` / `permissions` / `role_permissions`, enforced in
    dependencies at the API layer (not just the UI).
  - Login rate limiting, audit logging, request IDs, security headers.
  - Student endpoints: own profile, own registered courses, own attendance summary placeholder.
  - Lecturer endpoints: own courses, full course roster (ownership checked server-side).
  - Admin endpoints: list/create/deactivate users, read audit log.
- **Seed script**: 1 department, 3 courses, 2 lecturers, 40 students, registrations,
  2 class reps, 1 admin. Every screen is demoable.
- **Tests**: auth/RBAC, refresh rotation, geofence (haversine + polygon), attendance
  percentage/at-risk logic. Run without Docker (SQLite in-memory).
- **Flutter app** (one codebase, two entry experiences) with portal-aware login and
  student/lecturer home shells. Lightweight: no images on first paint, cached session.

## Stack choice (short)

**Backend:** FastAPI + SQLAlchemy 2 (async) + PostgreSQL/pgvector + Redis. Python was
chosen over NestJS for a one-developer build because the AI/RAG/OCR ecosystem
(embeddings, PDF extraction, DeepSeek client) is richer, the code volume is lower, and
async performance is ample for 15k–100k users. Everything is stateless; jobs and rotating
codes move to Redis.

**Client:** **Flutter**. One Dart codebase ships native Android, iOS (later), and desktop;
it performs well on low-end Android hardware, supports SQLite-backed offline caching
(`drift` in later phases), and compiles to a small download. Student and lecturer are
separate entry points (`StudentApp` / `LecturerApp`) sharing models and the API client.

**Assumptions (one line each):**
- "Session" means academic session (e.g. `2025/2026`); semester is `first` / `second`.
- Class rep is a per-course appointment (`class_reps`), not a global role.
- DeepSeek has no embeddings endpoint; the AI wrapper keeps embeddings provider-agnostic
  (default: local `bge-m3` / configurable), LLM calls go to DeepSeek. Phase 7.
- Admin web app is scheduled for Phase 2 alongside documents; Phase 1 ships the admin
  API and schema so it is not blocked.
- Demo file storage is local-disk in dev; S3/R2 in deployment (Phase 2).

---

## Quick start (Windows PowerShell)

```powershell
cd "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite"
Copy-Item .env.example .env

# 1. Start Postgres + Redis + API (Docker)
docker compose up --build -d

# 2. Apply migrations + seed (runs automatically in the container too)
docker compose exec api python -m app.db.migrate
docker compose exec api python -m app.seed

# 3. API docs
start http://localhost:8000/docs
```

Demo accounts (password for every seeded account: `AgoraDemo123!`):

| Portal | Login ID | Notes |
|---|---|---|
| Admin | `admin` | all admin endpoints |
| Lecturer | `STF-CS-001` | Dr. Ada Obi, CSC 301 + CSC 305 |
| Lecturer | `STF-CS-002` | Dr. Bala Musa, CSC 311 |
| Student | `CSC/2023/001` | class rep for CSC 301 |
| Student | `CSC/2023/002` | class rep for CSC 305 |

Login is portal-specific: a student account cannot authenticate through the lecturer
portal, and vice versa.

### Run the backend without Docker

Requires Python 3.11+ and a PostgreSQL 16 database with the `vector` extension.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
Copy-Item ..\.env.example ..\.env   # edit DATABASE_URL
python -m app.db.migrate
python -m app.seed
uvicorn app.main:app --reload
```

### Tests

```powershell
cd backend
pip install -e ".[dev]"
pytest -q
```

Tests use in-memory SQLite and do not need Docker or Postgres.

### Agora Office UI + engine

```powershell
cd "agora-office"; npm install; npm run dev      # http://localhost:5173

# Optional document engine (DOCX/ODT/PDF/ODF conversion)
cd "..\office-engine"; pip install -r requirements.txt; .\start-engine.bat
# http://localhost:8100/health
```

Native XLSX/PPTX import-export works without an office binary. Document
conversion needs Apache OpenOffice or LibreOffice installed (or the Docker
profile: `docker compose --profile office up -d office-engine`).
See `docs/openoffice-assessment.md` for why the engine is used instead of
porting the C++/UNO suite.

### Flutter app

```powershell
cd mobile
flutter pub get
flutter run -d windows          # or an Android emulator/device
# Point at a physical/LAN backend:
flutter run --dart-define=API_BASE_URL=http://192.168.1.20:8000
```

Android emulator default is `http://10.0.2.2:8000`; desktop default is
`http://localhost:8000`. Cleartext HTTP is allowed in debug only (see
`android/app/src/debug/AndroidManifest.xml` once the Flutter platform folders are generated
with `flutter create .`).

---

## Repository layout

```
agora suite/
├─ backend/
│  ├─ app/
│  │  ├─ core/           config, security, RBAC, rate limit, errors
│  │  ├─ db/             engine, Base, migration runner
│  │  ├─ models/         SQLAlchemy models for implemented modules
│  │  ├─ modules/
│  │  │  ├─ auth/        login portals, refresh rotation, /me
│  │  │  ├─ academics/   courses, rosters (student/lecturer/admin scoped)
│  │  │  ├─ admin/       user management, audit log
│  │  │  └─ attendance/  pure logic: percentage, at-risk, geofence
│  │  ├─ api/deps.py     authentication + permission dependencies
│  │  ├─ main.py
│  │  └─ seed.py
│  ├─ db/migrations/     canonical SQL migrations
│  └─ tests/
├─ mobile/               Flutter (student + lecturer entry points)
├─ agora-office/         React office suite (Documents, Sheets, Slides)
├─ office-engine/        FastAPI + headless OpenOffice/LibreOffice engine
├─ docs/                 architecture, ER diagram, API, OpenOffice assessment
├─ docker-compose.yml
└─ .env.example
```

## Module contract

Each backend module is a folder with `router.py` (HTTP only), `service.py` (rules and
ownership checks), `schemas.py` (Pydantic I/O). Modules never import another module's
router. Cross-module reads go through the shared models or a service function. This keeps
administration, clearance, and marketplace independently deployable later.

## Security notes (NDPA)

- Consent is recorded for location sharing (Phase 4); location is stored at
  building/geofence granularity only, with `expires_at` auto-expiry.
- Passwords are Argon2id. Refresh tokens are stored only as SHA-256 hashes.
- Audit log records actor, action, entity, IP, user agent and metadata for privileged actions.
- Student PII is never sent to the AI provider; prompts use opaque course/document IDs.
- Delete requests cascade personal rows and anonymise audit references (Phase 5 retention job).

See `docs/architecture.md`, `docs/er-diagram.md`, and `docs/api.md`.
