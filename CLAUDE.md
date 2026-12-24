# Working on Wasla (read first)

Wasla (wasla.akesn.com) is built in Lovable. This repo is two-way synced with Lovable on `main`: anything merged into `main` appears in Lovable within a minute. Read `AGENTS.md` too; it holds the project's technical decisions.

## Who decides
- AKESN owns the platform (code, brand, domain, cloud). 4Vision operates Chile under an exclusive, zero-fee licence (agreed December 2026; written agreement in progress).
- Regional admins (`admin_countries`): AKESN for the Middle East, Africa and Europe; 4Vision (`wasla@4vision.cl`) for Chile and the Americas. Never hard-code a region or person; use the admin scope helpers in `src/lib/admin-scope.ts`.
- Chile launches with commercial hosts whose chargers are declared public with the SEC (DS 12/2022 forbids selling charging from a private charger). Do not build flows that invite home hosts in Chile to charge for energy.

## How changes get in
- Never push to `main`. Work on a new branch and open a pull request into `main`. Ahmad (AKESN) or Raúl (4Vision) reviews and merges.
- Never rewrite pushed history (no force push, no rebase or squash of pushed commits) — it breaks Lovable's history.
- Code changes go through pull requests, not Lovable chat. Lovable is used only to publish and to apply reviewed database migrations, within a budget of 5 credits a day (AKESN covers the credits).
- No database changes from this repo. If a task needs one, put the exact SQL in `docs/sql/<TASK>.sql`, describe it in the pull request and stop: it is applied as a recorded migration before the pull request is merged.
- One task per pull request; keep it small enough to review on a phone.

## Payments
- Chile uses Mercado Pago Split de Pagos 1:1: each host connects their own account (OAuth) and Wasla's commission travels as `marketplace_fee`. The platform never holds hosts' money.
- Secrets are per country (`MP_<CC>_*`, `MP_TOKEN_KEY`) and live only in Lovable Cloud; never in the repo, chat or email. Real charges stay off until a country's `MP_<CC>_MODE` is `live`.

## Before opening the pull request
Run and make sure all pass:
```
npm install --no-package-lock
npx tsc --noEmit
node scripts/check-locales.mjs
npx vitest run
npm run build
```

## Product rules
- Simple and self-guiding: a normal person must not be able to make a mistake or get stuck. One job per screen; nothing pops up by itself.
- Less text, especially on phones (below 1024 px): one short title, no subtitle or explanation lines, hide empty or unknown values. Laptop widths may show more detail from the same component.
- Labels in normal sentence case in the body font; never monospace, never ALL CAPS.
- Every visible text goes through i18n with the same keys in `src/i18n/locales/{en,fr,ar,es}.json` (Arabic is right-to-left). Translate properly.
- The app name lives only in `APP_NAME` (`src/lib/brand.ts`); nothing country-specific is hard-coded (countries come from the `countries` table).
- Keep the colours; light and dark; tap targets at least 44 px.
- Keep every security rule: server-only writes, RLS, money rows untouched, demo chargers cannot be booked.

## Tasks
Ready-to-run task briefs live in `docs/tasks/`.
