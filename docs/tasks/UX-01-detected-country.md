# UX-01 — Confirm-your-country screen suggests the detected country, not Lebanon

Follow `CLAUDE.md` and `docs/design-principles.md` (rule 1). Branch + pull request into `main`; no database changes; no Lovable.

## Problem
A person in Santiago who signs in with Google lands on "Confirm your country" with **Lebanon** already selected, because `selected` starts as `useState("LB")` in `src/components/CountryProvider.tsx` and is then set to the profile country (which the signup trigger defaults to `LB` when no country is sent). One tap on Confirm fixes the account in Lebanon. All five accounts in production were in `LB` on 21 Nov 2026.

The visitor detection already exists (`resolveVisitor` in `src/lib/visitor-region.ts`: host header, time zone, language region) and `visitor` is computed in the provider for signed-in people too; it is simply not used here.

## What to change
1. In `CountryProvider`, when the profile country is **not** confirmed (`country_confirmed_at` is null), preselect `visitor.country` if it is an open country; otherwise keep the profile country. When it is confirmed, keep today's behaviour.
2. In `src/routes/auth.tsx`, the sign-up fallback stays `visitor.country` when open; replace the final `"LB"` fallback with the first open country only if no country is detected (keep `LB` if it is the only open one). Nothing country-specific is hard-coded beyond what exists today.
3. No change to the trigger: Google sign-ins already arrive with `country_confirmed_at` null, so with step 1 they see their detected country.

## Done when
- Browser time zone `America/Santiago`, new Google account: the screen shows Chile selected. Time zone `Asia/Beirut`: Lebanon.
- An account with a confirmed country never sees the screen again.
- A unit test covers the preselection rule (extend `tests/visitor-region.test.ts` or add one).
- All checks in `CLAUDE.md` pass. PR title starts with "UX-01:".
