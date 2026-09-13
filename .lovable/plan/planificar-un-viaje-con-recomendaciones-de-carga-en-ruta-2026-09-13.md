# Planificar un viaje con recomendaciones de carga en ruta

Sí, es posible. Agregamos un **planificador de viaje** dentro de la app del conductor: defines origen y destino, la app estima tu autonomía según la batería de tu vehículo, busca cargadores publicados a lo largo del corredor de ruta y la IA sugiere dónde parar a cargar (potencia, precio, desvío y disponibilidad).

## Alcance

**Nueva pantalla: "Planificar viaje"** (`/app/trip`)

1. **Entrada del viaje**
   - Campos origen y destino (texto libre con sugerencias de ciudades cubiertas por la red: Santiago, Valparaíso, Concepción, Beirut, etc.).
   - Selector de nivel de batería actual (%) — usa por defecto el vehículo del perfil (marca, modelo, capacidad kWh) si está configurado; si no, pide completar el perfil.
   - Consumo estimado estándar por segmento (kWh/100km editable, con default por tipo de vehículo).

2. **Cálculo de la ruta (sin APIs externas pagadas)**
   - Geocodificación y geometría de ruta vía **OpenRouteService o OSRM** (open source, capa gratuita) para obtener la polilínea y distancia real por carretera. Si no hay red/llave, fallback a línea recta con factor de corrección.
   - Segmentación del viaje en tramos según autonomía estimada: `autonomía_km = (batería% × capacidad_kWh / consumo) × factor_seguridad 0.85`.
   - Para cada punto donde la autonomía se agota, se buscan cargadores de la red dentro de un corredor (ej. 15 km) alrededor de la ruta.

3. **Recomendaciones con IA**
   - Nueva función de servidor `planTrip` (Lovable AI, `openai/gpt-6-astra` o el modelo actual del proyecto) que recibe: ruta, tramos, cargadores candidatos por tramo (potencia, precio, rating, desvío en km, disponibilidad) y devuelve:
     - Paradas sugeridas en orden, con nombre del cargador, cuánto cargar (%) y por qué.
     - Costo estimado total y tiempo de carga por parada.
     - Advertencias si algún tramo no tiene cobertura ("tramo sin cargadores: carga al 100% en X").
   - Manejo de errores del gateway según el contrato existente (429/402 con mensajes claros).

4. **Visualización**
   - Mapa (Leaflet, componente `ChargerMap` extendido) con la polilínea de la ruta, marcadores de paradas sugeridas numeradas y los demás cargadores del corredor atenuados.
   - Timeline vertical de paradas: cargador, potencia, precio, desvío, % de carga recomendado, botón **Reservar** que lleva al detalle del cargador con fecha/hora estimada de llegada pre-cargada.

5. **i18n completo**: claves nuevas en `es.json`, `en.json`, `ar.json` (incluye RTL). Estilo consistente con el diseño actual (rounded-2xl, tokens Ocean Deep).

## Qué NO cambia

- Reservas, wallet, host dashboard y demás flujos existentes.
- No hay base de datos nueva: el plan se calcula al vuelo (opcional: guardar el último viaje en `localStorage`).
- Sin costos externos: OSRM demo server o OpenRouteService tier gratuito; si falla, el fallback funciona offline con datos propios.

## Detalle técnico

- `src/lib/trip.functions.ts`: `planTrip` (createServerFn POST) — geocodifica (Nominatim), pide ruta a OSRM, filtra cargadores existentes (`listPublicChargers`) por corredor, llama a la IA y devuelve DTO plano.
- `src/lib/trip.ts` (client-safe): tipos, cálculo de autonomía, haversine distancia-punto-a-segmento.
- `src/routes/_authenticated/app.trip.tsx`: nueva ruta con su propio `head()` (título/descripción únicos).
- `ChargerMap.tsx`: prop opcional `routeLine: [number,number][]` para dibujar la polilínea y modo de marcadores numerados.
- `AppHeader.tsx`: enlace "Planificar viaje" en la navegación del conductor.
- Build limpio + verificación en preview de un viaje Santiago → Valparaíso.
