# Working on Wasla (read first)

Wasla (wasla.akesn.com) is built in Lovable. This repo is two-way synced with Lovable on `main`: anything merged into `main` appears in Lovable within a minute. Read `AGENTS.md` too; it holds the project's technical decisions.

## How changes get in
- Never push to `main`. Work on a new branch and open a pull request into `main`. Ahmad reviews and merges.
- Never rewrite pushed history (no force push, no rebase or squash of pushed commits) — it breaks Lovable's history.
- Do not use Lovable at all: no Lovable messages, builds or credits. Do not publish; Ahmad's Claude publishes after review.
- No database changes from this repo. If a task needs one, stop and describe the exact SQL in the pull request; Ahmad's Claude applies it after review.
- One task per pull request; keep it small enough to review on a phone.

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
