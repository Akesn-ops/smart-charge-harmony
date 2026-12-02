# UX-05 — A calmer driver map on phones

Follow `CLAUDE.md` and `docs/design-principles.md` (rules 2, 3 and 6). Branch + pull request into `main`; no database change; no Lovable.

## Problem
Below 1024 px the driver map stacks: search + Filters + Trip on top; Mapbox zoom, compass and pitch buttons on the side (`MapboxMap.tsx` adds `NavigationControl` at every width); the "Near me" button; the Map/List switch bar at the bottom; and the app's bottom tabs under it. Two bars at the bottom and controls that phones do not need (pinch zooms and rotates).

## What to change
1. Add `NavigationControl` only at 1024 px and wider (reuse `useIsMobile` or a `matchMedia` check at creation). Phones keep pinch and the "Near me" button.
2. Replace the bottom Map/List switch bar on phones with one toggle button in the top toolbar, next to Filters ("List" when the map shows, "Map" when the list shows). Laptop widths may keep today's switch.
3. On phones, show "Plan a trip" as an icon button with its label for screen readers only, so the top row fits in 375 px without wrapping.
4. No change to filters, pins, the charger card or the AI pick behaviour.

## Done when
- At 375 × 667 the map shows: one top row (search, Filters, List, trip icon), the map, "Near me", and the app's bottom tabs; nothing else floats.
- At 1280 px wide the zoom buttons are back and the layout is otherwise as today.
- Arabic (right-to-left) mirrors correctly; tap targets stay at least 44 px.
- All checks in `CLAUDE.md` pass. PR title starts with "UX-05:".

## Later, not in this task
A draggable bottom sheet for the list (Google Maps style) would be the next step, but it adds gesture code; decide after this simpler version is used.
