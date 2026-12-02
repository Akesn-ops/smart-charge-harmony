# UX-08 — Charger page: estimated cost and time before booking

Follow `CLAUDE.md` and `docs/design-principles.md` (rule 5). Branch + pull request into `main`; no database change; no Lovable.

## What exists (`src/routes/_authenticated/app.chargers.$id.tsx`)
Photo gallery, name, price per kWh, power status, opening hours, access note, accepted payment methods, the host's first name, a "Open in Maps" button and a booking sheet. The estimated cost appears only inside the booking sheet, from a kWh box that defaults to 20.

## Problem
The driver decides before opening the sheet. The page does not answer the two questions every driver has — "how much will it cost me?" and "how long will it take?" — although the profile stores the car's battery (`vehicle_battery_kwh`) and the charger its power (`power_kw`). The host, the strongest trust signal for a home charger, sits low on the page.

## What to change
1. Under the price, one line: "About {cost} and {time} for a full charge" where cost = battery kWh × price per kWh (`formatMoney`, country currency) and time = battery kWh ÷ charger kW, rounded up to the next 15 minutes (or "about 1 h 30 min"). This is "full from empty"; say so in the label text, no extra explanation line on phones.
2. No battery in the profile: show the line from the 20 kWh default the booking sheet already uses, with a link "Add your car" to `/app/profile`.
3. Prefill the booking sheet's kWh box with the battery size when known.
4. Move the "Your host" section directly under the price block. No other reordering.
5. Keep the calculation in a small pure function with tests (minutes rounding, missing battery, missing power → line hidden).

## Done when
- With a 60 kWh car and a 7 kW charger at 0.30/kWh the page shows about 18.00 and about 8 h 45 min (in the account currency format), before opening the sheet.
- Missing power or price hides the line; nothing shows "—".
- New strings in all four locales; all checks in `CLAUDE.md` pass. PR title starts with "UX-08:".
