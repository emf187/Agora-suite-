# Agora

A modular, local-first university portal: courses, live attendance, assignments,
library, messaging, AI study support and a lecturer Office Suite.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Production build:

```bash
npm run build
npm start
```

## Architecture

The portal is a **modular monolith**. Next.js route files are thin wrappers;
each product area lives in `src/modules/<feature>/` with its own components,
logic and manifest. Modules register with the gateway in
`src/core/gateway/`, which drives navigation, capabilities and per-deployment
feature toggles.

- Full guide: [`ARCHITECTURE.md`](./ARCHITECTURE.md)
- Module contracts: `src/modules/<id>/module.ts`
- Gateway: `src/core/gateway/`
- Shared UI: `src/components/ui`, `src/components/layout`
- Shared state/types: `src/lib`

Enable a subset of modules for a deployment:

```bash
NEXT_PUBLIC_AGORA_MODULES=attendance,courses,office,profile
```

## Office Suite

Lecturers open the Office Suite from the sidebar; the portal serves it at
`/office` and embeds the standalone Vite app from `public/office-app`. No second
server is required in development or production.

To refresh the embedded build after changing the standalone Office app:

```bash
npm run office:sync
```

The script builds `../agora suite/agora-office` by default. Set
`AGORA_OFFICE_DIR` to point at another checkout, then commit the regenerated
`public/office-app` so deployments stay self-contained.
`NEXT_PUBLIC_OFFICE_URL` is optional and only changes the "New tab" link.

## Environment

- `NEXT_PUBLIC_API_URL` — FastAPI base URL. Unset = local-first mode.
- `NEXT_PUBLIC_OPENROUTER_API_KEY` — optional AI key.
- `NEXT_PUBLIC_OPENROUTER_MODEL` — AI model override.
- `NEXT_PUBLIC_AGORA_MODULES` — comma-separated module allow-list.
- `NEXT_PUBLIC_OFFICE_URL` — optional standalone Office URL.
- `NEXT_PUBLIC_OFFICE_EMBED_PATH` — embedded Office entry point.
