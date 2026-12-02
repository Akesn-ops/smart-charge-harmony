# UX-06 — The public opening page speaks to the visitor's country

Follow `CLAUDE.md` and `docs/design-principles.md` (rules 4 and 7). Branch + pull request into `main`; no database change; no Lovable. Colours stay as they are (the colour proposal is still pending Ahmad).

## Problem (in `src/routes/index.tsx` and `src/components/opening/`)
1. The opening page has its own language buttons built from `SUPPORTED_LANGS`, so a visitor in Chile sees AR / EN / FR / ES. The shared `LanguageSwitcher` already limits languages to the detected country; this page does not use that rule.
2. The copy is per language, not per country, and parts of it are Lebanese: the power statuses "Grid / Generator / No power", "Cut your generator bill", and "Pay the host directly. The app never holds your money", which will stop being true where a payment provider is enabled.
3. The phone preview prints "—" for price and kW when there are no examples, and otherwise shows prices from any open country with no currency (today: Lebanese demo prices in USD shown to Chilean visitors).
4. "I drive an EV" and "I have a charger" both go to `/auth` with nothing remembered, so after signing up the person is asked again what they want (`/onboarding`).

## What to change
1. Language buttons: same rule as `LanguageSwitcher` — the detected open country's languages; all four only when no country is detected.
2. Country-dependent lines come from the country row, never from code that names a country:
   - "The app never holds your money" and "Pay the host directly": only when the country's `wallet_enabled` is false and its `payment_methods` contain no online provider. Otherwise use a neutral line ("Pay in the app or as your host accepts").
   - The "Grid / Generator / No power" legend and the "Cut your generator bill" solution line: no column decides this today. Propose one boolean on `countries` (for example `shows_power_source`, true for Lebanon) as SQL in the PR description for Ahmad's Claude to apply. This one part waits for the column; ship the rest of the task without it.
3. Phone preview: examples only from the visitor's country, price formatted with `formatMoney` in that country's currency; when there are none, show an illustrative static card with no numbers instead of "—".
4. Pass the choice: "I drive an EV" → `/auth?intent=driver`, "I have a charger" → `/auth?intent=host`. Carry it through sign-up so `/onboarding` saves it and skips the question (`saveAccountIntent`).

## Done when
- A visitor detected in Chile sees ES/EN only, no generator or "Grid" wording, no Lebanese prices, and no "—".
- A visitor in Lebanon sees today's page.
- Signing up from "I have a charger" lands on the first-charger flow without the "what do you want to do" question.
- All checks in `CLAUDE.md` pass. PR title starts with "UX-06:".
