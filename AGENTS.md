<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Maps/routing use Mapbox: browser renders with the public token (VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN); server calls go through src/lib/mapbox.server.ts, which prefers the gateway secret token and falls back to the public token — so adding an sk. token needs no code change.
- Trip distances come only from Mapbox Directions; never show straight-line estimates — fail with an error + retry instead.
- Appearance preferences are stored per authenticated user in browser storage through ThemeProvider, not profile writes, to keep visual settings independent of business data and server flows.
- Product name is defined in src/lib/brand.ts as APP_NAME; shared branding uses this value so renaming does not require editing the logo.
- Proposal context uses the existing support request category and one nullable solution-line field with shared validated choices, so enquiries reuse the secure inbox rather than a separate sales workflow.
- Host-facing driver names are projected server-side only after charger ownership scoping; return abbreviated names without driver profile fields or identifiers to minimise exposure.
- Initialise translated UI in the server's default language and restore stored language after hydration, so public pages do not mismatch server-rendered text.
- The opening page uses isolated copy, styles and browser-language state after hydration; it never writes authenticated language or appearance preferences, so the redesign cannot affect signed-in screens.
- Map marker colours come from global semantic CSS tokens so Mapbox DOM markers and app controls follow the same theme.
- Driver map and trip place search share local matching normalisation; Mapbox queries use mapboxSearchText to preserve user spelling and street numbers while canonicalising known aliases.
- Charger galleries and access notes live in charger_details with ownership-checked server writes and signed private-bucket URLs; photo_url remains the first photo for existing listings and approval checks.
- Live power reports and driver alerts use authenticated SELECT-only tables with ownership-checked server writes; power updates and new-booking guards lock the charger row so outages cannot race past booking protection.
- Support assistant answers only from src/lib/assistant-knowledge.ts and escalates specific-charge/money/safety/account questions into support_requests (via_assistant) with a server-side keyword guard, so hard limits don't depend on the model alone.
- Country configuration comes from public.countries; browser settingsFor uses its hydrated catalog, while server handlers load per-request rows and profile country so no user-country state is shared across server requests.
- CountryProvider blocks operational screens until country confirmation and availability; coordinates are matched locally against country outlines and never sent or stored, while only an attempted-location marker is kept per tab.
- Country catalog has authenticated SELECT-only table access; anonymous signup reads expose choices and availability with operational values redacted, and authenticated catalog caches are keyed by identity to prevent anonymous settings replacing account settings. Configuration writes verify has_role(admin), and profile country confirmation is ownership-checked server-only.

- Charger payment choices live in SELECT-only charger_payment_methods with ownership-checked server writes; legacy host defaults are backfilled once and retained but no longer written.
- Session payment_method and transaction session_id link new settlements; missing historical methods are direct payments without rewriting ledger rows. Wallet authorization belongs to the driver, direct receipt confirmation to the charger owner, and service-only SQL locks session, charger, country and wallets for atomic idempotent settlement.
- Country wallet_enabled gates top-ups and wallet method availability server-side; admin switches verify has_role before privileged updates, preserving stored balances when disabled.
- Notifications use recipient-scoped SELECT-only notifications with database event triggers and authenticated recipient-filtered mark-read writes; legacy power_notifications rows are preserved and unread alerts copied once, so all new power alerts share the bell without relaxing legacy columns.
- Notification templates are client-safe language keys without personal names or contact details; rejection reasons are shortened and redacted server-side, and cancellation actor metadata distinguishes driver cancellations from host actions.
- Public charger reads (list, map, search, charger page, network summary, trip corridor) go through public-chargers.server.ts: every open country, demo chargers dropped per country when demo_hidden or real approved public chargers reach demo_hide_threshold; is_demo has no browser grant, so these reads run server-side with explicit public filters, and public counts only include real chargers.
- Account deletion never hard-deletes the auth user (FK cascades would destroy money records): account-data.functions.ts clears profile details, photos, favourites, support threads and review text, cancels pending bookings, unpublishes chargers, logs only the date in account_deletions, then soft-deletes via auth.admin.deleteUser(id, true); it refuses while a booking or unsettled session is in progress. Data export returns only the caller's own rows.
