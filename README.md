# Agora

Agora is an academic platform: a school portal, an Office suite, a FastAPI
backend and a Flutter mobile shell.

**This is the unified Agora repository.** It hosts the Next.js portal at the
repository root, the standalone Office editor, the FastAPI backend, the
conversion engine and the Flutter mobile shell. The portal serves the Office
build from `public/office-app`.

Start with [ARCHITECTURE.md](ARCHITECTURE.md) for the module and adapter
contract.

| Area | Status |
|---|---|
| Auth, RBAC, PostgreSQL schema, seed data | built |
| Office editor (Documents, Sheets, Slides) + engine | built |
| Portal (root Next.js app: dashboards, attendance, Office embed) | shipped |
| Academics, admin, attendance, messaging, notifications, AI API modules | planned; manifests registered |
| Flutter mobile shell | planned |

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
- **Gateway tests**: route mounting, planned-module isolation and adapter
  registration. They do not need Docker or Postgres.
- **Office editor** (`agora-office/`): Documents (TipTap), Sheets (custom formula
  engine), Slides (presenter mode), each a code-split module behind the module
  gateway. Local storage or the API repository, selected by adaptation.
- **Office engine** (`office-engine/`): stateless FastAPI conversion service with
  native XLSX/PPTX and capability-gated ODF/PDF conversion.
- **Mobile** (`mobile/`): placeholder for the Flutter student/lecturer shell;
  the target feature-module layout is documented in `mobile/README.md`.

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

# 1. Portal (root)
npm install
npm run dev        # http://localhost:3000

# 2. Office editor
cd agora-office
npm install
npm run dev        # http://localhost:5173

# 3. Backend
cd ..\backend
pip install -e ".[dev]"
python -c "import asyncio; from app.core.db import run_migrations; asyncio.run(run_migrations('db/migrations'))"
python -m app.seed
uvicorn app.main:app --reload

# 4. API docs
start http://localhost:8000/docs
```

The backend `Dockerfile` and `office-engine/Dockerfile` are the deployment
inputs; `docker-compose.yml` is available for local orchestration.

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
Copy-Item ..\.env.example .env      # edit DATABASE_URL
python -c "import asyncio; from app.core.db import run_migrations; asyncio.run(run_migrations('db/migrations'))"
python -m app.seed
uvicorn app.main:app --reload
```

### Tests

```powershell
cd backend
pip install -e ".[dev]"
pytest -q
```

The gateway tests check route mounting, planned-module isolation and adapter
registration. They do not need Docker or Postgres.

### Agora Office UI + engine

```powershell
cd "agora-office"; npm install; npm run dev      # http://localhost:5173

# Optional document engine (DOCX/ODT/PDF/ODF conversion)
cd "..\office-engine"; pip install -r requirements.txt; .\start-engine.bat
# http://localhost:8100/health
```

Native XLSX/PPTX import-export works without an office binary. Document
conversion needs Apache OpenOffice or LibreOffice installed.
See `docs/openoffice-assessment.md` for why the engine is used instead of
porting the C++/UNO suite.

Refresh the embedded Office copy served by the portal after changing the
standalone editor:

```powershell
npm run office:sync
```

### Mobile app (planned)

`mobile/` currently contains only the placeholder `lib/` tree. The target
Flutter module layout, gateway and API contract are documented in
`mobile/README.md`; `flutter create .` will generate the platform folders when
implementation starts.

---

## Repository layout

```
agora suite/
├─ src/                          Next.js portal (modular monolith)
│  ├─ app/                       thin route wrappers
│  ├─ core/gateway/              portal module + adapter gateway
│  ├─ modules/<feature>/         portal feature modules
│  ├─ components/                shared UI and layout
│  └─ lib/                       shared state, seed, types
├─ public/office-app/            built Office app served by the portal
├─ package.json                  portal scripts and dependencies
├─ next.config.ts                portal config
├─ agora-office/                 React Office editor (Documents, Sheets, Slides)
│  ├─ src/
│  │  ├─ App.tsx                 thin shell; resolves home/editor from the registry
│  │  ├─ core/gateway/           module registry, adapter gateway, defaults
│  │  ├─ modules/                dashboard, documents, sheets, slides manifests
│  │  ├─ components/icons.tsx
│  │  ├─ lib/                    engine client, formula, storage, fonts, repository
│  │  └─ types.ts
│  ├─ playtest*.cjs              browser checks
│  └─ dist/                      production build
├─ backend/
│  ├─ app/
│  │  ├─ core/
│  │  │  ├─ gateway/             module registry, adapter gateway, defaults
│  │  │  ├─ config.py            settings (reads backend/.env)
│  │  │  ├─ db.py                async engine, Base, lifespan
│  │  │  ├─ security.py          JWT, hashing, rate limiting
│  │  │  └─ ai_config.py         model prompts and limits
│  │  ├─ modules/
│  │  │  ├─ auth/                router + manifest (active)
│  │  │  ├─ office/              router + manifest (active)
│  │  │  └─ <planned>/           manifest only; mounts nothing
│  │  ├─ api/v1.py               gateway-mounted v1 router
│  │  ├─ models.py               SQLAlchemy models
│  │  ├─ seed.py
│  │  └─ main.py                 app assembly only
│  ├─ db/migrations/             canonical SQL migrations
│  └─ tests/                     gateway contract tests
├─ office-engine/                FastAPI + headless OpenOffice/LibreOffice
├─ mobile/                       Flutter shell placeholder
├─ docs/                         roadmap, OpenOffice assessment, scaling
├─ ARCHITECTURE.md
└─ .env.example
```

## Module contract

The full contract, tables and recipes are in [ARCHITECTURE.md](ARCHITECTURE.md).
In short:

- Portal features are `src/modules/<id>/module.ts` manifests. `src/lib/nav.ts`
  projects the registry into role-based navigation.
- Office features are `src/modules/<id>/module.ts` manifests. The shell resolves
  the home screen and editor from `moduleGateway`; editors stay code-split.
- API features are `app/modules/<id>/module.py` manifests. Routers define no
  prefix, the manifest owns it, and `app/api/v1.py` mounts the active modules.
- External capabilities are adapters: `repository`, `engine`, `api`, `storage`
  in Office; `database`, `ai`, `office-engine`, `storage` in the API. Highest
  priority wins, and each module declares the adapters it requires.
- Adding a feature is one folder plus one registration line. Planned modules
  register their contract but mount nothing until their status changes.

## Security notes (NDPA)

- Consent is recorded for location sharing (Phase 4); location is stored at
  building/geofence granularity only, with `expires_at` auto-expiry.
- Passwords are Argon2id. Refresh tokens are stored only as SHA-256 hashes.
- Audit log records actor, action, entity, IP, user agent and metadata for privileged actions.
- Student PII is never sent to the AI provider; prompts use opaque course/document IDs.
- Delete requests cascade personal rows and anonymise audit references (Phase 5 retention job).

See [ARCHITECTURE.md](ARCHITECTURE.md), `docs/scalability-and-upgrade-path.md`,
and `docs/agora-office-ms-office-roadmap.md`.
