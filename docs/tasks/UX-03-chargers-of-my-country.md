# UX-03 — Signed-in drivers see only chargers of their country

Follow `CLAUDE.md` and `docs/design-principles.md` (rule 4). Branch + pull request into `main`; no database changes; no Lovable.

## Problem
`listPublicChargers` (`src/lib/chargers.functions.ts`) returns approved public chargers from **every open country**. With Chile and Lebanon both open, a Chilean account sees the Lebanese demo network on its map and list.

## What to change
1. In `src/routes/_authenticated/app.index.tsx`, keep only chargers whose `country` equals the account country (`useCountry().settings.code`) before filtering, mapping, search (`MapSearch`) and the AI pick. Keep the query key and server function as they are, so the public charger page and other readers do not change.
2. When the account country has no chargers yet, show the existing empty state with one action that fits rule 7 (for example "Become a host" to `/become-host`), not an empty map without explanation.
3. The demo seeding (`ensureDemoNetwork`) keeps running only for `LB`, as today.

## Done when
- A `CL` account sees no `LB` charger in the map, list, search or AI pick; an `LB` account sees exactly what it sees today.
- A test covers the country filter.
- All checks in `CLAUDE.md` pass. PR title starts with "UX-03:".
