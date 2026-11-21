# UX-02 — The driver map opens where the driver is

Follow `CLAUDE.md` and `docs/design-principles.md` (rules 1 and 2). Branch + pull request into `main`; no database changes; no Lovable.

## Problem
`/app` (`src/routes/_authenticated/app.index.tsx`) always opens on the account country's fixed `mapCenter`. The driver's position is only used after tapping "Recentre" (`MapboxMap.tsx`). Leading charging apps open on the driver.

## What to change
1. On first load of `/app`, check `navigator.permissions.query({ name: "geolocation" })`.
   - `granted`: centre on the device position at street level (reuse the existing `GeolocateControl.trigger()`), and sort the list by distance from it.
   - `prompt` or `denied`, or the API is missing: keep today's country centre. Nothing pops up by itself (`CLAUDE.md`); the existing locate button stays the way to ask.
2. If the device position is outside the account country's `search_bbox`, keep the country centre (UX-04 will offer to switch country).
3. Make the locate button the clear way to see nearby chargers: short label "Near me" (new i18n key in all four locales), same 44 px target.

## Done when
- With location already allowed, `/app` opens on the driver's street, not the country centre.
- With location not yet allowed, no browser prompt appears until the driver taps "Near me".
- Lebanon accounts behave the same as today when location is not allowed.
- All checks in `CLAUDE.md` pass. PR title starts with "UX-02:".
