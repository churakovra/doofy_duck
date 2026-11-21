# Web application

The browser client is under `src/`. `AccountGame.tsx` composes the account game, run, audio and rendering components. See [the code map](../../docs/ARCHITECTURE.md) for ownership and [the root README](../../README.md) for startup and verification commands. Gameplay rules belong to `@doofy-duck/game-sim`; current rules are in [ARCADE_SIMULATION.md](../../docs/ARCADE_SIMULATION.md).

## Building UI

- Use `FlightPanel` for in-game screens with a heading and actions; use `FlightResult` for score and pickup summaries. Keep API calls and gameplay decisions outside these presentation blocks.
- Use `GameDialog` for overlays inside the game frame. Give it localized title and close labels, and restore focus to the opening control when closing.
- Use `GameButton` for game actions and controls. Share color, spacing, and type tokens from `style.css`; keep feature-specific layout styles with the feature.
- Check new screens at phone widths and short viewport heights. Keep primary actions tappable and test keyboard focus and dismissal for overlays.
