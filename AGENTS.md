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
- Mapbox browser uses VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN; server prefers gateway secret then public token, supporting sk. tokens unchanged.
- Trip distances come only from Mapbox Directions; never show straight-line estimates — fail with an error + retry instead.
- Appearance preferences are stored per authenticated user in browser storage through ThemeProvider, not profile writes, to keep visual settings independent of business data and server flows.
- Shared branding uses APP_NAME from src/lib/brand.ts so renaming leaves the logo unchanged.
- Proposals reuse secure support inbox/category with one nullable, shared-validated solution line; no separate sales workflow.
- Host driver names are abbreviated server-side after charger ownership scoping; omit driver profile fields/IDs to minimise exposure.
- Initialise translated UI in the server's default language and restore stored language after hydration, so public pages do not mismatch server-rendered text.
- Opening copy/styles/language are isolated after hydration; global opening-only theme tokens and reduced-motion queries preserve signed-in screens and never write preferences.
- Map markers use global semantic tokens for consistent themes; measure sheet height for control clearance and restrict dragging to its handle to preserve scrolling/search.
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
- Account deletion clears personal data, cancels pending bookings, unpublishes chargers and logs only the deletion date before soft-deleting auth; never hard-delete (money-record cascades). Refuse during bookings/unsettled sessions; export only caller-owned rows.
- Scope flow/host/admin polish; label phone tables. SignedInNavigation owns layout, AppHeader permissions/actions; clear bottom links on maps/booking bars to avoid overlap.
- Admin routes share an admin layout that verifies has_role before rendering; AppHeader has a separate admin mode, and To do/Network components reuse existing protected functions without changing database state. Legacy admin routes redirect with their search parameters so stored notification links remain usable.
- Account intent is persisted server-only separately from roles; charger-insert trigger assigns hosting atomically, so preferences never confer permissions and existing hosts remain unchanged.
- Notifications list, unread counts and mark-read are recipient-and-mode scoped server-side with mode-keyed caches; account/support surfaces remain shared without mounting the other mode's operational data.
