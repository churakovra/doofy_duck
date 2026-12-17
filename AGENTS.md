# Doofy Duck contributor guide

Doofy Duck is an account-backed Telegram Mini App game. React/PixiJS presents a
shared TypeScript simulation, TypeScript Core verifies runs, and Python/PostgreSQL
provide identity, account and economy services. Read [README.md](README.md) for
scope and startup commands.

## Repository map

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): runtime flow, source ownership and code locations.
- [docs/README.md](docs/README.md): documentation index and topic map.
- [docs/ARCADE_SIMULATION.md](docs/ARCADE_SIMULATION.md) and [contracts/simulation/README.md](contracts/simulation/README.md): shared rules and fixtures.
- `apps/web`: browser game and interface; `packages/game-sim`: TypeScript rules.
- `services/core`: TypeScript run verification; `services/platform`: Python identity and economy.
- `deploy`: local service stack and smoke tooling.

Read the nearest component `AGENTS.md` and the current topic documentation for details.

## Conventions

- Branch from `master` using `feature/`, `fix/`, `docs/` or `chore/` prefixes.
- Commit in coherent units with an imperative subject. Do not mix unrelated
  refactors or formatting churn into a behavioural change.
- Code documents describe implemented behaviour only. If a change alters a rule
  or contract, update the relevant doc and tests in the same change.
- Keep issued simulation identities, historical fixtures and migrations
  compatible; do not regenerate frozen fixtures for unrelated changes.
- Never commit credentials, local `.env*` files or generated build output.

## Verification

Run the narrowest check that can fail for the touched area, then the full gate
before reporting done:

```sh
npm run check                     # types, lint, tests, web build
npm run check:backend             # Python: ruff, mypy, pytest; Core: tsc, vitest
npm run check:backend:integration # needs PLATFORM_TEST_DATABASE_URL,
                                  # ECONOMY_TEST_DATABASE_URL, CORE_TEST_DATABASE_URL
npm run check:backend:smoke       # cross-service smoke, needs the local stack
```

`make run` starts the local stack; `make status` and `make logs SERVICE=...` inspect it.
State which checks were skipped and why.

## Ignored and local-only paths

`.env*` (except `.env.example`), `.worktrees/` and tool caches are not committed.
Never commit credentials or local environment files.
