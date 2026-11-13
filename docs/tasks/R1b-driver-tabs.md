# R1b — Driver side: three tabs (Map, Bookings, Account)

Follow `CLAUDE.md`. Branch + pull request into `main`; no database changes; no Lovable.

## Goal
Drivers get exactly three tabs in the bottom bar (phones) and the header (laptops): **Map**, **Bookings**, **Account**. Today they have four: Explore, Trip, History, Wallet (`mainLinks` for `role === "driver"` in `src/components/AppHeader.tsx`).

## What to change
1. **Tabs.** Driver tabs become Map (`/app`), Bookings (`/app/history`), Account (`/app/profile`). Trip stays reachable from the "Plan a trip" button on the map (already there); Wallet moves inside Account. Old links (`/app/trip`, `/app/wallet`, `/app/ai`, `/app/support`) keep working.
2. **Bookings** (`src/routes/_authenticated/app.history.tsx`): the current booking (pending, confirmed, checked in or charging) at the top with its one next step as a single button — Directions, I've arrived, Confirm the reading, or Pay the host — using the flows that already exist on the reservation and session pages. Past bookings below. When there are none: one button "Find a charger" to `/app`.
3. **Account** (`src/routes/_authenticated/app.profile.tsx`): profile, language, country, "Payments in the app — coming soon" (link to the existing wallet page), Help (form, assistant, email; WhatsApp only where a number exists — reuse the existing support components), Install the app, the driver/host mode switch only when the person also hosts, Sign out.
4. **Top menu.** Remove links that now live inside these tabs; keep the bell, language and help button.
5. **Less text** on the screens you change and on any driver screen still showing long explanations (charger page, booking, session, settlement), following the product rules in `CLAUDE.md`.

## Done when
- On a phone a driver sees exactly three tabs; a current booking shows one next step; old links still open the right place.
- No typewriter-style labels; almost no explanatory text on a phone.
- All checks in `CLAUDE.md` pass; new text keys exist in all four locale files.
- Pull request title starts with "R1b:"; the description lists the screens changed and anything not done.
