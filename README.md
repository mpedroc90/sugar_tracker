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

## Deploy

`.github/workflows/deploy.yml` publishes `dist/pwa` to GitHub Pages on every push to `main`.

One-time setup: repo Settings → Pages → Source = "GitHub Actions". Site URL: `https://<user>.github.io/sugar_tracker/`.

The workflow sets `BASE_PATH=/sugar_tracker/` for the build; local dev and `pnpm build` default to `/`.
