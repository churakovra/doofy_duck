# Documentation map

Start with the [root README](../README.md) for setup and current capabilities.
The [code map](ARCHITECTURE.md) identifies source ownership. Product intent is not
stored in this repository; it lives in the separate internal product documentation.

| Document | Use it for |
| --- | --- |
| [Arcade simulation](ARCADE_SIMULATION.md) | Rules, compatibility and fixture limits |
| [Simulation contract](../contracts/simulation/README.md) | Fixtures and deliberate regeneration |
| [Backend operations](BACKEND_OPERATIONS.md) | Service operation, recovery and acceptance |
| [Telegram bot setup](TELEGRAM_BOT_SETUP.md) | Launch identity and local bot configuration |

HTTP contracts describe [account authentication](../contracts/http/account-auth-v1.md),
[runs](../contracts/http/core-run-v1.md), [wallets](../contracts/http/economy-wallet-v1.md)
and [the shop](../contracts/http/economy-shop-v1.md).
