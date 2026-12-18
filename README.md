# sugar_tracker

My son sugar tracker. Quasar (Vue 3 + TypeScript) app in PWA mode.

## Requirements

- Node `^22.12`, `^24` or `>=26`
- [pnpm](https://pnpm.io) 10 (version pinned via `packageManager`; use `corepack enable`)

## Commands

```bash
pnpm install                          # install deps (root)
(cd src-pwa && pnpm install)          # install service worker deps
pnpm dev                              # dev server (PWA mode) with hot reload
pnpm lint                             # eslint + prettier check
pnpm format                           # prettier write
pnpm typecheck                        # vue-tsc
pnpm test                             # unit tests (vitest)
pnpm build                            # production PWA build -> dist/pwa
```

CI (`.github/workflows/ci.yml`) runs frozen-lockfile install, lint, typecheck, tests and build on every pull request.

## Local backend (Supabase)

Prerequisites: [Docker](https://docs.docker.com/get-docker/) (running) and the [Supabase CLI](https://supabase.com/docs/guides/cli/getting-started) (`brew install supabase/tap/supabase`).

```bash
pnpm db:start     # supabase start  - boot local Postgres + Auth + Studio (first run pulls images)
pnpm db:stop      # supabase stop   - stop the stack
pnpm db:reset     # supabase db reset - drop local DB, re-apply supabase/migrations + seed.sql
pnpm db:status    # supabase status - print local URLs and keys
```

Local endpoints: API `http://127.0.0.1:54321`, Studio `http://127.0.0.1:54323`, Mailpit (auth emails) `http://127.0.0.1:54324`, Postgres `127.0.0.1:54322`. If a port is taken by another Supabase project, run `supabase stop --project-id <other>` or change ports in `supabase/config.toml`.

Migrations live in `supabase/migrations/`. Create one with `supabase migration new <name>`, then `pnpm db:reset` to verify it applies to a fresh DB.

### Environment variables

Copy `.env.example` to `.env` (git-ignored). It documents both targets:

| Var                 | Local                    | Remote                               |
| ------------------- | ------------------------ | ------------------------------------ |
| `SUPABASE_URL`      | `http://127.0.0.1:54321` | `https://<project-ref>.supabase.co`  |
| `SUPABASE_ANON_KEY` | from `supabase status`   | Dashboard -> Project Settings -> API |

Never commit `.env` or the `service_role` key.

## Deploy

`.github/workflows/deploy.yml` publishes `dist/pwa` to GitHub Pages on every push to `main`.

One-time setup: repo Settings → Pages → Source = "GitHub Actions". Site URL: `https://<user>.github.io/sugar_tracker/`.

The workflow sets `BASE_PATH=/sugar_tracker/` for the build; local dev and `pnpm build` default to `/`.
