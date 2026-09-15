# Especializar Chargelink para Líbano

Esta copia queda enfocada exclusivamente en Líbano: ciudades libanesas, precios en USD con equivalente en libras libanesas, y la app en árabe e inglés.

## 1. Un solo país: Líbano

- Se elimina toda opción de Chile en la app: el selector de país del mapa, el del perfil y el del formulario de publicación desaparecen; todo queda fijo en Líbano.
- El mapa abre centrado en Beirut.
- Al publicar un cargador, las ciudades disponibles son Beirut, Trípoli y Sidón.
- El buscador y los textos de ejemplo del planificador de viaje usan lugares libaneses (por ejemplo "Beirut → Trípoli").
- La página de inicio deja de mencionar Chile: la etiqueta pasa a "Líbano · Global" y las estaciones de ejemplo muestran nombres y precios libaneses.

## 2. Moneda: USD con equivalente en LBP

- Todos los precios, la billetera, las ganancias y los costos estimados pasan a USD.
- Junto a cada monto en USD se muestra el equivalente aproximado en LBP, calculado con una tasa de cambio definida en un solo lugar y fácil de actualizar (valor inicial: 89.500 LBP por USD), con la nota de que es un valor referencial.
- La recarga de saldo y los montos de bienvenida se ajustan a cifras razonables en USD.

## 3. Idiomas: árabe e inglés

- Se quita el español del selector; quedan árabe (por defecto, con lectura de derecha a izquierda) e inglés.
- Se revisan los textos en árabe e inglés para que no quede ninguna mención a Chile ni a pesos chilenos.
- Los mensajes que hoy están escritos directamente en español dentro del código se pasan a las traducciones.

## 4. Datos de demostración libaneses

- Se borran los cargadores de demostración de Santiago de la base de datos.
- Se crean seis puntos de demostración en Líbano con coordenadas reales, por ejemplo: Beirut Centro, Hamra, Achrafieh, Puerto de Trípoli, Sidón Costa y Aeropuerto de Beirut, con potencias y precios en USD.
- La siembra automática que se ejecuta cuando la red está vacía usa estos mismos puntos.

## Detalles técnicos

- Nuevo módulo `src/lib/country.ts`: `COUNTRY_CODE = "LB"`, lista de ciudades con coordenadas, centro/zoom del mapa, `CURRENCY = "USD"`, `LBP_PER_USD`, y helper `formatMoney(amount)` que devuelve USD + equivalente LBP.
- Archivos a ajustar: `src/routes/index.tsx`, `src/routes/__root.tsx` (metadatos), `src/routes/_authenticated/app.index.tsx` (quitar `countryFocus`, centrar en Beirut), `app.profile.tsx`, `app.wallet.tsx`, `app.reservations.$id.tsx`, `app.sessions.$id.pay.tsx`, `app.trip.tsx`, `host.new.tsx`, `host.index.tsx`, `host.earnings.tsx`, `host.reservations.tsx`, `src/lib/sessions.functions.ts`, `reservations.functions.ts`, `ai.functions.ts` (prompts solo Líbano/USD), `demo-network.ts`, `useRealtimeNotifications.ts`.
- i18n: `src/i18n/index.ts` pasa a `lng: "ar"`, `fallbackLng: "en"`, recursos solo `ar`/`en`; `LanguageSwitcher` con AR/EN. Se elimina `es.json` y el valor `preferred_language` por defecto.
- Migración: `DELETE` de los cargadores demo chilenos por nombre, `INSERT` de los seis puntos libaneses, y actualización de `seed_demo_chargers()` y del crédito de bienvenida en `handle_new_user()` a USD. (El borrado de filas requiere tu confirmación al aplicar la migración.)
- Los metadatos de cada página (título y descripción) se actualizan a la propuesta libanesa.
- Verificación: revisión de compilación y recorrido con navegador de inicio, mapa, publicación de cargador y billetera.
