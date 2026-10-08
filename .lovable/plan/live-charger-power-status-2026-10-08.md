# Live charger power status

- Hosts choose mains, generator, or no power for each charger from their dashboard.
- Show status and warnings for reports older than six hours on map pins, charger lists, and charger pages. Add a Powered now filter; unknown status remains clearly labelled, never invented.
- Block new bookings when a charger is marked no power, and notify drivers with existing active bookings when power is lost.
- Preserve private photos, approval checks, all existing payment flows, and Arabic/French/English support.

## Technical details
- Add authenticated SELECT-only power-status and driver-notification tables, with ownership-checked server writes and row-level access.
- Serialize booking creation and power updates at the database boundary to avoid booking/power-change races; persist notifications and deliver via Realtime.
- Use existing semantic status colour tokens and shared display components.
- Verify permissions, booking protection, translations, and preview build logs; authenticated UI checks depend on an available authorized preview session.
