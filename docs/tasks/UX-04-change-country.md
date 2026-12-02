# UX-04 — Change country from Account, and a hint when location and country disagree

Follow `CLAUDE.md` and `docs/design-principles.md` (rules 1 and 4). Branch + pull request into `main`; no database change; no Lovable.

## Problem
Once a country is confirmed there is no way to change it. In `src/routes/_authenticated/app.profile.tsx` the country is a read-only grey box. A person who picked the wrong country (as every production account did before UX-01) is stuck there, and only a database edit fixes it.

## What to change
1. In the profile page, make the country a select of the open countries (`useCountry().countries` where `is_open`), saved with the existing server function `confirmCountry` (`src/lib/profiles.functions.ts`). After saving, invalidate `account-country` and `profile` so map, currency and languages follow. The language select keeps only languages the new country offers (`confirmCountry` already falls back to the country default).
2. Guard the change on the server, in `confirmCountry`, when the account already has a confirmed country that differs: refuse with a friendly i18n error if the person has any charger (`chargers.host_id`), any reservation that is not finished or cancelled, or a wallet balance above 0. Moving those across countries would mix currencies. Wallet rows are not touched (money rows rule).
3. On `/app`, when UX-02 finds the driver outside the account country's `search_bbox` and inside an **open** country's box, show one small line above the map: "Looks like you are in Chile. Switch?" with a single "Switch" button that runs the same save. It shows at most once per session, is dismissible, and is not a pop-up (inline, no modal).

## Done when
- A driver-only account can switch Lebanon ↔ Chile from the profile; map, prices and language options follow without a reload.
- A host with a charger, or anyone with an open reservation or wallet balance, gets a clear refusal and nothing changes.
- The hint appears for a Lebanon account located in Santiago, and never for an account already in the right country.
- New strings in all four locales; tests for the server guard; all checks in `CLAUDE.md` pass. PR title starts with "UX-04:".
