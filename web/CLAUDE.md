# CLAUDE.md

## Project

The rack configurator, Angular 21 standalone, ported from `../site/` (see README.md). Folder guide
in `ARCHITECTURE.md`, decisions in `docs/adr/`. Static site: no backend, no router, no auth.

## Commands

```bash
bun start             # copy assets into public/, dev server
bun run build         # copy assets, production build
bun run test          # unit tests via @angular/build:unit-test (vitest)
bun run test:e2e      # Playwright smoke test
bun run lint          # ESLint
bun run check:params  # rack.ts vs the .scad model and site/app.js
```

## Rules for this app

- `models/rack.ts` is the one typed module for the catalogue, SCHEMA, validation, share links
  and the parts list. Pure functions over `RackState`, no DOM. Keep it in step with
  `hardware/3d-prints/rack-lib.scad` and, while it lives, `site/app.js` (`check:params` fails on drift).
- Share links must stay readable: `?c=` is base64 of the UTF-8 JSON of the state, keys in SCHEMA
  order. `rack.spec.ts` round-trips links made by `site/app.js`.
- State changes go through `RackStore.update(fn)`: it clones, normalizes, saves the link,
  records undo and schedules the render.
- Signals throughout, `computed()` for derived state. No RxJS subscriptions.
- Colours and sizes are tokens in `src/styles/_tokens.scss`; the site's classes are in
  `src/styles/_site.scss` (global, ported as is until the Datum × Tally identity).

## Component selectors

- `app-*`: feature components; `ui-*`: shared components (`ui-seg`).
- The feature's panels inject the page-provided `RackStore` (see ARCHITECTURE.md).
