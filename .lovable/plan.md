# Botones de acceso al planificador de viaje

El planificador ya existe en `/app/trip` (con su enlace en el menú superior). Este cambio lo hace más visible con botones directos en las dos pantallas clave del conductor.

## Cambios

1. **Botón en el mapa (Explorar, `/app`)**
   - En `src/routes/_authenticated/app.index.tsx`, junto al encabezado de la página (cerca del botón de recomendación IA), agregar un botón destacado **"Planificar viaje"** con ícono de ruta (`Route` de lucide) que navega a `/app/trip` mediante `<Link>`.
   - Estilo consistente: `rounded-2xl`, fondo `primary`, mismo lenguaje visual que el botón de IA existente.

2. **Botón en el perfil del conductor (`/app/profile`)**
   - En `src/routes/_authenticated/app.profile.tsx`, dentro de la tarjeta del vehículo (o justo debajo), agregar un botón/enlace **"Planificar viaje"** que lleva a `/app/trip`.
   - Lógica contextual: si el vehículo no tiene marca/batería configurados, el planificador ya pide completar el perfil — el botón refuerza ese flujo natural.

3. **i18n**
   - Reutilizar la clave existente `nav.trip` si su texto sirve ("Planificar viaje" / "Plan a trip" / "تخطيط رحلة"); si no, agregar claves `trip.cta` en `es.json`, `en.json` y `ar.json`.

## Qué NO cambia

- Nada del planificador en sí, ni reservas, wallet, host ni demás flujos.
- Sin base de datos ni APIs nuevas.

## Detalle técnico

- Solo ediciones en dos archivos de rutas + posiblemente 3 archivos de traducción.
- Navegación con `<Link to="/app/trip">` (ruta ya existente y tipada).
- Verificación: build limpio y revisión visual de ambos botones en la preview.
