# Agora architecture

Agora is built from **independent feature modules** behind **adapter
gateways**. A feature owns its UI, routes and data access; the shell only knows
the module registry. An external capability (database, AI, storage, conversion
engine, realtime) is an adapter, so the product can move from a local demo to a
hosted deployment without rewriting features.

The repository is unified; the surfaces stay independently deployable:

| Deployable | Folder | Responsibility |
|---|---|---|
| Portal | `src/` (repository root) | role-based academic portal, attendance, Office embed |
| Office editor | `agora-office/` | documents, spreadsheets, presentations |
| API | `backend/` | FastAPI modular monolith: auth, office, future modules |
| Conversion engine | `office-engine/` | stateless OpenOffice/LibreOffice and OOXML service |
| Mobile shell | `mobile/` | Flutter student/lecturer app (planned) |

The portal consumes the Office build from `public/office-app` and talks to the
API over HTTP. Each deployable can still be released, scaled or replaced on its
own schedule.

---

## The module contract

Every feature — in the portal, the Office app, the API and (later) mobile — has
the same shape:

```ts
// TypeScript
{
  id: string
  name: string
  description: string
  version: string
  status: 'active' | 'beta' | 'planned'
  order?: number
  // what the module contributes
  home?: LazyExoticComponent<ComponentType<DashboardProps>>
  editor?: LazyExoticComponent<EditorComponent>
  fileKind?: 'doc' | 'sheet' | 'slides'
  provides?: string[]
  // what it needs from the adapter gateway
  requires?: AdapterKind[]
}
```

```python
# Python
ModuleManifest(
    id="office",
    name="Office",
    description="...",
    version="1.0.0",
    router=router,
    prefix="/office",
    tags=("Office",),
    status="active",
    provides=("office.files", "office.engine"),
    requires=("database", "office-engine"),
)
```

Rules:

1. A module is usable only after it registers with the gateway.
2. The shell imports the **manifest**, never another feature's internals.
3. Prefixes and mount points belong to the manifest, not to `main.py`.
4. `status="planned"` registers the contract but mounts nothing. A future
   release turns the router on without touching the app assembly.
5. A module declares the adapter kinds it needs; deployments can satisfy them
   differently.

---

## Portal (`src/`)

The portal is a modular Next.js monolith at the repository root. Route files in
`src/app/` are thin wrappers; each product area lives in
`src/modules/<feature>/` with its own components, logic and manifest.

- Module registry: `src/core/gateway/`
- Navigation projection: `src/lib/nav.ts`
- Shared UI: `src/components/ui`, `src/components/layout`
- Shared state/types: `src/lib`
- Office embed: `src/modules/office/` and `public/office-app/`

Register a portal module in `src/modules/index.ts`; navigation and page titles
update from the registry. `NEXT_PUBLIC_AGORA_MODULES` limits a deployment to a
subset. Full detail: [docs/portal-architecture.md](docs/portal-architecture.md).

---

## Office editor (`agora-office/`)

The React shell (`src/App.tsx`) resolves the home screen and the editor from
`moduleGateway`. Editors stay code-split: Dashboard, DocEditor, SheetEditor and
SlidesEditor are separate chunks loaded on demand.

### Modules

| Module | File kind | Owns | Chunk |
|---|---|---|---|
| `dashboard` | — | home screen, create/import/search, engine status | `Dashboard.js` |
| `documents` | `doc` | TipTap editor, page setup, DOCX/ODT/PDF export | `DocEditor.js` |
| `sheets` | `sheet` | workbook UI, formula engine, CSV/XLSX/ODS | `SheetEditor.js` |
| `slides` | `slides` | deck editor, themes, presenter mode, PPTX | `SlidesEditor.js` |

Registration lives in `src/modules/index.ts`; manifests live in
`src/modules/<id>/module.ts`. `VITE_OFFICE_MODULES=a,b` restricts a build to an
allow-list.

### Adapters

| Kind | Default | Used for |
|---|---|---|
| `repository` | `local-repository`; `api-repository` when `VITE_API_URL` is set | file load/save |
| `engine` | `http-engine` | import/export and conversion through `office-engine` |
| `api` | `fastapi` or `local` | base URL and mode |
| `storage` | `browser-storage` | browser persistence |

Resolution is highest `priority` first, then registration order. Features call
`adapterGateway.require<EngineAdapter>('engine')`; no feature imports
`lib/engine.ts` directly. A new vendor is a registration in
`src/core/gateway/defaults.ts`, not a feature rewrite.

### Adding an Office module

1. Create `src/modules/<id>/module.ts` with `defineModule({...})`.
2. Put components under `src/modules/<id>/components/`.
3. Register the manifest in `src/modules/index.ts`.
4. If it introduces a file kind, add it to `FileKind` and the dashboard filters.

No shell edit is required: the dashboard quick cards come from
`moduleGateway.creators()`.

---

## API (`backend/`)

The backend is a **modular monolith**: one FastAPI process, one database, but
each feature owns its router and manifest. `app/main.py` is only assembly;
`app/api/v1.py` asks the gateway to mount the active routers under `/api`.

| Module | Status | Mount | Provides | Requires |
|---|---|---|---|---|
| `auth` | active | `/api/v1/auth` | login, sessions, RBAC | database |
| `office` | active | `/api/v1/office` | files, engine health | database, office-engine |
| `academics` | planned | `/api/v1/academics` | courses, rosters | database, storage |
| `admin` | planned | `/api/v1/admin` | users, audit | database |
| `attendance` | planned | `/api/v1/attendance` | sessions, check-in | database |
| `messaging` | planned | `/api/v1/messaging` | threads | database, storage |
| `notifications` | planned | `/api/v1/notifications` | inbox, digest | database |
| `ai` | planned | `/api/v1/ai` | study companion | database, ai |

Registration lives in `app/modules/__init__.py`; manifests live in
`app/modules/<id>/module.py`. `AGORA_MODULES=auth,office` restricts a
deployment.

### Adapters

| Kind | Default id | Backing |
|---|---|---|
| `database` | `postgres` | async SQLAlchemy engine + session factory |
| `ai` | `deepseek` | provider, model, base URL, key, daily token limit |
| `office-engine` | `http-engine` | conversion service URL and timeout |
| `storage` | `local-disk` | office storage driver and root |

`GET /api/v1/health` reports active modules and registered adapters.
`GET /api/v1/office/engine` resolves the `office-engine` adapter and probes its
`/health`, so clients do not need to know where the engine runs.

### Active routes

```
GET  /api/v1/health
GET  /api/v1/
POST /api/v1/auth/{admin,lecturer,student}/login
POST /api/v1/auth/refresh
GET  /api/v1/auth/me
POST /api/v1/auth/logout
GET  /api/v1/office/files
PUT  /api/v1/office/files
DEL  /api/v1/office/files/{file_id}
GET  /api/v1/office/engine
```

### Adding an API module

1. Create `app/modules/<id>/{router.py,module.py}`.
2. Define the router without a prefix; declare the prefix in the manifest.
3. Register the manifest in `app/modules/__init__.py`.
4. Add a gateway test asserting the mounted path.

`app/main.py` and `app/api/v1.py` do not change.

---

## Conversion engine (`office-engine/`)

A stateless FastAPI service on port 8100. It reports available capabilities at
`/health`; the Office UI hides conversions the service cannot perform. Apache
OpenOffice/LibreOffice is used for conversion; XLSX and PPTX are handled
natively with openpyxl and python-pptx. It has no database and can be scaled
horizontally or replaced by a hosted adapter.

---

## Mobile (`mobile/`)

The Flutter client is a placeholder in this branch. Its target layout mirrors
the portal and API module ids, with the same gateway idea in Dart:

```
lib/
├─ core/gateway/          module registry + adapter gateway
├─ core/api/              HTTP client, token storage
└─ features/<feature>/    one folder per module (attendance, academics, ...)
```

See `mobile/README.md`.

---

## Environment

| Variable | Where | Effect |
|---|---|---|
| `DATABASE_URL` | backend | async Postgres URL |
| `JWT_SECRET` | backend | access/refresh signing key |
| `CORS_ORIGINS` | backend | comma-separated allowed origins |
| `AGORA_MODULES` | backend | optional module allow-list |
| `DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL` | backend | AI adapter settings |
| `OFFICE_ENGINE_URL` | backend | conversion engine base URL |
| `OFFICE_STORAGE_DRIVER` / `OFFICE_STORAGE_DIR` | backend | storage adapter |
| `VITE_API_URL` | office | switches repository to the API |
| `VITE_OFFICE_MODULES` | office | optional module allow-list |

---

## Deploy flow

1. **Portal** (repository root): `npm run build`, deploy the Next.js app.
2. **Office**: `npm run build` inside `agora-office/`, then `npm run office:sync`
   from the root copies the build into `public/office-app`.
3. **API**: deploy `backend/`; point `OFFICE_ENGINE_URL` at the engine.
4. **Conversion engine**: deploy `office-engine/` independently.
5. Portal, API and engine are released independently from the same repository.
   Modules stay behind their gateways; no deployable imports another feature's
   internals.

The Office refactor is behaviour-neutral: the same editors, storage schema,
sample accounts and attendance sheet load from the new module paths.
