# UX-07 — Readable text everywhere and one style for sign-in and onboarding

Follow `CLAUDE.md` and `docs/design-principles.md` (rule 6). Branch + pull request into `main`; no database change; no Lovable. Colours and fonts stay as they are.

## Problem
Measured on `main` (1 Dec 2026): `text-[10px]` appears 38 times in 21 files and `text-[11px]` 16 times — text below 12 px, hard to read on phones. Corners use five radii (`rounded-md` 60, `rounded-lg` 61, `rounded-xl` 72, `rounded-2xl` 85, `rounded-full` 61), and `font-extrabold` 37 times next to `font-bold`/`font-semibold`. On the sign-in screen (`src/routes/auth.tsx`) one form mixes three button styles and 10 px field labels.

## What to change
1. Replace every `text-[10px]` and `text-[11px]` with `text-xs` (12 px), checking each place still fits at 375 px (badges and map pins may need `leading-none` or a shorter label, never a smaller font).
2. Sign-in, sign-up, forgot password, confirm-country and onboarding screens: buttons use the shared `Button` variants with no extra radius or font classes; inputs use the shared `Input`; labels use `Label` at the default size; cards `rounded-lg` (12 px). Headings `font-semibold`, no `font-extrabold`.
3. Write the rule into `docs/design-principles.md` under "Visual system": text 12 px minimum; cards and buttons `rounded-lg`; pills `rounded-full` only for filters and chips.
4. Do not restyle other screens in this task; later tasks follow the rule as they touch them.

## Done when
- `grep -r "text-\[10px\]\|text-\[11px\]" src` returns nothing.
- The five auth/onboarding screens use only shared components and look the same in light and dark, phone and laptop.
- All checks in `CLAUDE.md` pass. PR title starts with "UX-07:".
