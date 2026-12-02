# Wasla design principles

Approved by Raúl (4Vision) on 21 Nov 2026. These rules apply to every screen, whoever builds it (Claude, Lovable or a person). They sit on top of the product rules in `CLAUDE.md`; where the two disagree, `CLAUDE.md` wins until it is updated.

## The rules

1. **Location first, country second.** The app starts from where the person is (device location, then time zone and language) and suggests the matching open country. It never assumes Lebanon. The country can be changed in one tap from Account.
2. **Value in the first second.** A driver lands on chargers near them; a host lands on their charger and what it earned. No in-between screen unless the person understands why it is there.
3. **One main action per screen.** One filled button; everything else is secondary or in a menu.
4. **Only what belongs to the country.** Languages, currency, payment methods, legal text and chargers all come from the `countries` row. Nothing from another market reaches the screen (no Lebanese demo chargers for a Chilean account, no Arabic or French switch where the country does not offer them).
5. **Visible trust.** Real photo, identified host, latest power report and an estimated price before booking. Payment screens use calm, plain wording.
6. **One visual system.** Shared tokens for colour, type, radius and spacing; no hand-written colours or sizes on a single screen. No text below 12 px.
7. **Nothing empty or technical.** Never a "—" in place of data, never a system message to the person. When there is nothing to show, say so and offer the next step.
8. **Co-branding: a 4Vision and AKESN production.** Both marks appear together, at equal weight, wherever the AKESN mark appears today (public footers) and on the sign-in screen and Account › About. Wasla stays the product name and the only logo in the app header.

## Visual system (proposal, not yet applied)

`CLAUDE.md` says "Keep the colours". The changes below therefore need Ahmad's agreement and a matching update to `CLAUDE.md` before any task applies them.

| Element | Today | Proposal |
| --- | --- | --- |
| Opening background | Full-bleed bright cyan with a coral circle | Light background; cyan only as an accent (pins, active state) |
| Action colour | Black, cyan or coral depending on the screen | Black for the main action; cyan for "available"; coral for alerts only |
| Type | Display extra-bold plus sans; 10 px field labels | One family; text at 13, 15 and 20 px; semibold titles; nothing below 12 px |
| Radius | 8, 12 and 16 px mixed | 12 px for cards and buttons; pill only for filters |
| Mobile map | Zoom, compass, recentre, Map/List switch and bottom tabs | Search on top, one "my location" button, list as a bottom sheet |

## Brand assets

- AKESN: `src/assets/akesn-logo.png.asset.json` (used by `AkesnBrand`).
- 4Vision: `docs/brand/4vision-logo-source.png` is the source artwork only (1024 × 1024, solid dark background, 1.2 MB). It cannot go on a light or dark footer as is. Task BR-01 needs a transparent, flat version, ideally SVG, in a light and a dark variant.

## Planned tasks

Briefs in `docs/tasks/`:

| Task | What it fixes | Status |
| --- | --- | --- |
| UX-01 | Confirm-country screen suggests the detected country | Merged (PR #45) |
| UX-02 | Driver map opens where the driver is | Merged (PR #46) |
| UX-03 | Only chargers of the account country | Merged (PR #47) |
| UX-04 | Change country from Account; hint when location and country disagree | Brief ready |
| UX-05 | Calmer driver map on phones | Brief ready |
| UX-06 | Opening page per country; driver/host choice carried into sign-up | Brief ready; one part needs a `countries` column |
| UX-07 | No text below 12 px; one style for sign-in and onboarding | Brief ready |
| UX-08 | Charger page shows estimated cost and time before booking | Brief ready |
| BR-01 | 4Vision and AKESN co-branding | Waiting for a flat, transparent 4Vision logo |

Suggested order: UX-07 (small, touches the first screens everyone sees), UX-06, UX-04, UX-08, UX-05.
