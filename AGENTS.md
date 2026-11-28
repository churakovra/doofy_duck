# Doofy Duck

Doofy Duck is a development foundation for an account-backed Telegram Mini App game. React/PixiJS presents a shared TypeScript simulation, TypeScript Core verifies runs, and Python/PostgreSQL provide identity, account and economy services. Read [README.md](README.md) for current scope and startup commands.

## Repository map

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): runtime flow, source ownership and code locations.
- [docs/README.md](docs/README.md): documentation index and topic map.
- [docs/ARCADE_SIMULATION.md](docs/ARCADE_SIMULATION.md) and [contracts/simulation/README.md](contracts/simulation/README.md): shared rules and fixtures.
- `apps/web`: browser game and interface; `packages/game-sim`: TypeScript rules.
- `services/core`: TypeScript run verification; `services/platform`: Python identity and economy.
- `deploy`: local service stack and smoke tooling.

Read the nearest component `AGENTS.md` and the current topic documentation for details.

## Product intent

This repository contains code and engineering documentation only. Product intent,
requirements and open product questions live in the separate internal documentation
repository in the `doofy_duck_docs` folder next to this repository's main working
copy (`../doofy_duck_docs` from the main checkout, `../../doofy_duck_docs` from a
worktree under `.worktrees/`). It is not part of this repository and must not be
copied into it.

- Treat that folder as read-only input. Do not edit it from a code session.
- If a behaviour is missing from the product requirements, stop and get it decided
  there. Do not infer product rules from the current code and do not invent them.
- Requirements carry stable IDs (`P-xx`). Cite the ID alone in the branch
  description, commit body or pull request when a change implements or alters it.
  Never quote requirement text, and never add a link or path into the internal
  repository in committed files.
- Code documents describe implemented behaviour only. Keep product intent distinct
  from implemented behaviour, and report contradictions instead of silently
  resolving them.

## Workflow

- Branch from `master` using `feature/`, `fix/`, `docs/` or `chore/` prefixes.
- Use git worktrees under `.worktrees/` for parallel work; it is ignored and not
  committed. Remove a worktree when its branch is finished.
- Commit in coherent units with an imperative subject. Do not mix unrelated
  refactors or formatting churn into a behavioural change.
- Push to `origin` and open a pull request for anything beyond a trivial fix.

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

`.env*` (except `.env.example`), `.agent-workflow/`, `.worktrees/`
and tool caches are not committed. Never commit credentials or local environment
files, and never copy internal product documents into this repository.

## Instruction scope

Follow system, developer, and user instructions before repository guidance.
Use component instructions for local context. Check the code and contracts for current behavior.
