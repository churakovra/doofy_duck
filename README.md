# Doofy Duck

Doofy Duck is a Telegram Mini App arcade game: tap to keep a duck aloft, thread the pipes, grab coins and stars, and spend them on duck skins and world themes in the account shop.

A deterministic TypeScript simulation runs in the React/PixiJS client and is replayed independently by a TypeScript verification service. A Python/FastAPI platform handles Telegram sign-in, accounts, wallets, the shop and settled rewards in PostgreSQL. Completed runs are verified against the same rules that issued them, not trusted from the browser.

## Architecture

- `packages/game-sim`: deterministic 60 Hz simulation, seeded world generation, collectibles and versioned run descriptors.
- `apps/web`: React + PixiJS client, Russian/English UI, synthesized audio, IndexedDB recovery and touch/keyboard controls.
- `services/core/typescript`: signed run issuance, input replay verification, checkpoints and durable completion events.
- `services/platform`: Telegram launch-data validation, sessions, accounts, immutable wallet ledger, shop and settlement worker.
- `deploy`: Docker Compose local stack (PostgreSQL, Platform, Core, settlement worker, Caddy gateway).
- `contracts`: HTTP, event and simulation contracts with fixtures.

Completed runs flow browser -> Core replay -> durable outbox -> Platform inbox -> settlement worker -> wallet ledger.

## Run locally

Requires Node.js with npm, Python 3.15 with [uv](https://docs.astral.sh/uv/) and Docker Compose.

```sh
make install
make run
```

Open <http://127.0.0.1:4173/>. The first run creates ignored local credentials in `.env.dev` and connects a development Telegram identity. `make stop` stops containers without deleting data; `make status` and `make logs SERVICE=platform` inspect the stack.

## Checks

```sh
npm test                          # unit and replay tests
npm run check                     # types, lint, tests, web build
npm run check:backend             # Python ruff/mypy/pytest and Core checks
npm run check:backend:smoke       # cross-service smoke, needs local stack
npm run check:backend:integration # needs test database URLs
```

Database-backed tests skip when their test database URLs are absent. See [docs/BACKEND_OPERATIONS.md](docs/BACKEND_OPERATIONS.md) for configuration and recovery.

## Status

Working local vertical slice, not a commercial release. Coins (`FEATHER`) and Stars (`GAME_STAR`) are internal balances; Telegram Stars top-ups/payouts and paid continue are not implemented. Real Telegram device acceptance, hosted deployment and production economy activation remain open. Replay verification proves inputs obey the rules; it does not prove a human played.
