# Plan: ChargeLink stakeholder-demo sprint

## Goal
Make the existing driver + host MVP shine in a live stakeholder demo so you can walk through a complete, believable end-to-end story in 5-10 minutes.

## Current state (verified)
The app already has a working two-sided flow:
- Landing, auth, role onboarding (driver / host).
- Driver: map exploration, connector/availability filters, AI charger recommendation, favorites, date/time reservation, QR/manual check-in, live simulated charging session, wallet payment, history.
- Host: dashboard with availability toggle, add charger with AI price suggestion, incoming reservation management (confirm / reject / no-show), QR code page, earnings.
- Cross-cutting: wallet top-ups, profile/vehicle, real-time notifications, ES/EN/AR + RTL.

What is still missing for a polished demo is curated demo data, a quick reset mechanism, and a couple of stakeholder-facing "wow" screens.

## Scope
A short, focused sprint. No real payment gateway, no OCPP hardware, no full admin portal yet.

## Phase 1: Demo data & quick reset
- Seed realistic public chargers in Santiago, Valparaiso and Beirut (varied power, connectors, prices, ratings, addresses).
- Create a protected `seedDemoData()` server function that, when called, ensures:
  - a demo driver account with a funded wallet,
  - a demo host account with one active charger and one pending reservation from the driver,
  - sample completed sessions, reviews and earnings transactions.
- Add a small "Reset demo" button on the landing page (visible only in preview / behind a simple passcode) so the meeting starts from a compelling, consistent state.

## Phase 2: Demo-day UX hardening
- Verify language switching persists across all routes and reloads (already implemented; run an end-to-end check).
- Add loading skeletons and friendly empty states on the driver list, host dashboard and wallet screens so the demo never shows blank panels.
- Mobile responsiveness pass: map panel on small screens, host reservation cards, wallet forms.
- Add "my location" button on the map and ensure Google Maps navigation opens from the reservation detail.
- Polish the printable QR page with a cleaner layout and host instructions.

## Phase 3: Stakeholder-facing narrative features
- Build a lightweight public `/network` (or landing section) "Network Pulse" that shows live marketplace KPIs:
  - total public chargers, active sessions today, average price, recent successful payments, top host cities.
- Add a small host earnings chart/visual on `/host/earnings` to make revenue tangible.
- Improve the driver AI recommendation card so it uses the driver's vehicle profile (battery, connector) and shows an estimated cost + trip note.

## Phase 4: Demo collateral
- Generate a concise demo script (English/Spanish) with the exact click path:
  1. Landing → sign in as driver.
  2. Explore map → run AI pick.
  3. Book a slot.
  4. Switch to host → approve reservation.
  5. Back to driver → QR check-in → start simulated session.
  6. Stop session → pay from wallet → review host.
  7. Switch to host → see earnings.
  8. Show Network Pulse.
- Refresh the one-page PDF overview if needed.
- Provide demo-account credentials and a short Arabic RTL screenshot check.

## Phase 5: Rehearsal & quality gate
- Run the full flow via Playwright/screenshots.
- Confirm clean build, no console errors, real-time toasts fire, and the app looks good on mobile and desktop.
- Publish a stable preview URL for the meeting.

## Options
- Essential path: Phases 1, 2 and 4 — fastest route to a smooth demo.
- Recommended path: Essential + Phase 3 Network Pulse — gives the stakeholder a strong "marketplace is alive" impression.
- Post-meeting path: real payment integration (Stripe/Paddle), OCPP connector research, and full Admin/Enterprise portal.

## Deliverable
A stable preview URL plus a printed demo script, ready for a confident stakeholder meeting.
