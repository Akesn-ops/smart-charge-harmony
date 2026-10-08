# AKESN themes and driver map

## Changes
- Replace the ocean palette with accessible AKESN light/dark tokens; automatically follow the device theme.
- Add automatic, light and dark choices to the profile. Remember the choice per signed-in user on this browser, without changing profile data or server functions.
- Centralize the displayed name in `APP_NAME` and add “by AKESN” beneath it.
- Make the driver map fill the available screen, with floating search and connector filters, price pins, and a compact bottom charger sheet with photos, status, power, connector, price and one booking action. Unavailable chargers stay visible with struck-through prices.
- Preserve access to trip planning, AI recommendations and existing guidance.

## Technical details
- Frontend only: shared theme provider, semantic CSS tokens, profile selector, header/brand and driver-map presentation.
- Mapbox continues using light-v11/dark-v11 and follows resolved theme changes.
- Preserve existing geographic proximity calculations; label distance as geographic proximity, not driving distance. No routing, server functions, security rules or stored data changes.
- Check mobile/desktop layouts, theme switching, contrast and current build logs. Authenticated checks depend on an available preview session.