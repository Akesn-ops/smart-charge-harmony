# BR-01 — "A 4Vision and AKESN production": both marks together

Follow `CLAUDE.md` and `docs/design-principles.md` (rule 8). Branch + pull request into `main`; no database changes; no Lovable.

## Decision
Wasla is a joint production of 4Vision and AKESN (Raúl, 21 Nov 2026). Both marks appear together, at equal visual weight. Wasla stays the product name and the only logo in the app header.

## Status (5 Dec 2026)
Done with a flat, single-colour 4Vision mark drawn in SVG from the source artwork (`src/components/brand/FourVisionMark.tsx`), shown beside AKESN in the public footers. When 4Vision provides an official vector logo, swap it into that one component.

## Blocker before coding (original)
`docs/brand/4vision-logo-source.png` is a 1024 × 1024 glossy raster on a solid dark background (1.2 MB). It cannot sit on a footer as is. Needed from 4Vision: a flat, transparent version, ideally SVG, in a light and a dark variant, plus the wordmark spelling to use in alt text ("4Vision").

## What to change (once the asset exists)
1. Add a `CoBrand` component in `src/components/brand/` that shows the AKESN mark (existing `AkesnBrand` asset) and the 4Vision mark side by side, same height, with a short i18n line "A 4Vision and AKESN production" (new key in all four locales; Arabic right-to-left).
2. Replace `<AkesnBrand />` with `<CoBrand />` in the footers of `src/routes/index.tsx` and `src/routes/become-host.tsx`; add it to the footer of `/solutions` if it shows the AKESN mark.
3. Show `CoBrand` small at the bottom of the sign-in screen (`src/routes/auth.tsx`) and in Account › About (driver and host account pages).
4. Light and dark themes both legible; images lazy-loaded with width and height set.

## Done when
- Both marks appear together in every place listed, in light and dark, on phone and laptop.
- The app header still shows only Wasla.
- All checks in `CLAUDE.md` pass. PR title starts with "BR-01:".
