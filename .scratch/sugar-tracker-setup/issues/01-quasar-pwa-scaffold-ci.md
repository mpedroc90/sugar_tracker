# 01: Quasar PWA scaffold + CI

**What to build:** A Quasar app in PWA mode that builds and runs locally, showing a placeholder home page inside a basic app layout. Lint, unit tests and production build run automatically in CI on every pull request, so later tickets land on a green baseline.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] App starts in dev mode and renders the placeholder home page in an app layout
- [ ] Production PWA build succeeds
- [ ] pnpm is the package manager: lockfile `pnpm-lock.yaml` committed, no npm/yarn lockfiles, `packageManager` field pinned
- [ ] Lint and at least one passing unit test are wired to package scripts runnable with `pnpm`
- [ ] CI installs with pnpm (frozen lockfile), runs lint, unit tests and build on every PR and passes
- [ ] README documents pnpm install, dev, test and build commands
