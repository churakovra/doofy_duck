# Doofy Duck

Doofy Duck is a Telegram Mini App arcade game: tap to keep a duck aloft, thread
the pipes, grab coins and stars, then spend them on duck skins and world themes
in the account shop.

It is a full-stack project rather than a browser toy. A deterministic TypeScript
simulation runs in the React/PixiJS client and is replayed independently by a
TypeScript verification service. A Python/FastAPI platform handles Telegram
sign-in, accounts, wallets, the shop and settled rewards in PostgreSQL. The same
simulation source powers both sides, so a completed flight is checked against
the rules that issued it, not trusted from the browser.

## How it fits together

- **Game rules (`packages/game-sim`)**: 60 Hz fixed-step simulation with integer
  milli-pixel geometry, seeded world generation, collectibles and versioned
  run descriptors. Historical simulation configurations and fixtures stay
  resolvable so issued runs remain verifiable.
- **Web client (`apps/web`)**: React UI and PixiJS rendering, Russian and English
  copy, synthesized audio, IndexedDB flight recovery, periodic checkpoints, a
  cosmetic shop preview and touch/keyboard controls. The playfield scales as one
  360 x 580 frame inside the Telegram viewport.
- **Core (`services/core/typescript`)**: issues signed run descriptors, replays
  submitted input traces, stores checkpoints and emits a durable completion
  event when replay verification succeeds. It owns its own PostgreSQL database.
- **Platform (`services/platform`)**: Telegram launch-data validation, rotating
  refresh sessions, accounts, the immutable wallet ledger, offers and purchases,
  and a settlement worker that credits verified completions. Platform and
  Economy use separate databases; services never read each other's tables.
- **Local stack (`deploy`)**: Docker Compose runs PostgreSQL, Platform, Core,
  the settlement worker and a Caddy gateway that serves the game and routes API
  traffic on a single origin.

Completed runs flow browser -> Core replay -> durable outbox -> Platform inbox ->
settlement worker -> wallet ledger. Browser-side balances are never imported into
an account wallet.

## Run locally

Prerequisites: Node.js with npm, Python 3.15 with [uv](https://docs.astral.sh/uv/),
and Docker Compose. With Docker running:

```sh
make install
make run
```

Then open <http://127.0.0.1:4173/>. The first `make run` generates ignored local
credentials in `.env.dev` and adds the local economy defaults without overwriting
existing settings. Vite serves the game and proxies `/api` through the local
gateway; Ctrl-C stops Vite, and `make stop` stops the containers without deleting
database data.

Useful local commands:

```sh
make status                      # container status
make logs SERVICE=platform       # follow one service's logs
make run DEV_USER_ID=123456      # use another local development identity
```

Local startup connects a fixed development Telegram identity automatically.
There is no anonymous practice mode and no browser-only wallet. Real Telegram
launches are validated with signed `initData`; see
[docs/TELEGRAM_BOT_SETUP.md](docs/TELEGRAM_BOT_SETUP.md) for bot setup and a
local real-Telegram test build. Local credentials and development authentication
are not for public deployment.

## Checks

```sh
npm test                          # fast unit and replay tests
npm run check                     # types, lint, tests and web build
npm run check:backend             # Python ruff/mypy/pytest and TypeScript Core checks
npm run check:backend:smoke       # cross-service smoke, needs the local stack
npm run check:backend:integration # full database checks, needs test database URLs
```

The integration checks require `PLATFORM_TEST_DATABASE_URL`,
`ECONOMY_TEST_DATABASE_URL` and `CORE_TEST_DATABASE_URL` pointing to dedicated
PostgreSQL test databases. Without them, unit checks run and database-dependent
tests are skipped with a reason. CI runs the web and backend checks without a
database. See [docs/BACKEND_OPERATIONS.md](docs/BACKEND_OPERATIONS.md) for
configuration, recovery and operational limits.

## Repository layout

```text
apps/web/                  React + PixiJS Telegram Mini App client
packages/game-sim/         deterministic TypeScript gameplay rules
services/core/typescript/  run issuance, replay verification, checkpoints, outbox
services/platform/         FastAPI auth, accounts, economy wallet, shop, settlement
contracts/                 HTTP, event and simulation contracts with fixtures
deploy/                    local Compose stack, gateway, scripts and smoke tool
docs/                      architecture, simulation rules and operations
```

Good entry points: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the code
map, [docs/ARCADE_SIMULATION.md](docs/ARCADE_SIMULATION.md) for rules and
replay compatibility, and [contracts/simulation/README.md](contracts/simulation/README.md)
for fixtures.

## Project status

This is a working local vertical slice, not a commercial release.

- Account-backed play, replay verification, checkpoint recovery, wallet
  settlement and the cosmetic shop work in the local stack and are covered by
  automated tests.
- Verified run completions are durably delivered and settled; the ledger is
  immutable and operator commands can audit it.
- Coins (`FEATHER`) and Stars (`GAME_STAR`) are internal balances. Telegram Stars
  (XTR) top-ups and payouts are not implemented, and paid continue is not built.
- Real Telegram device acceptance, a hosted deployment, load/capacity evidence
  and production economy activation remain open. Replay verification proves the
  inputs obey the rules; it does not prove a human played.
