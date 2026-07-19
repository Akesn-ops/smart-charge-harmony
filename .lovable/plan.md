# Arreglar i18n + respuestas sobre QR y pruebas reales

## Diagnóstico del problema de idioma

El selector EN/AR **sí funciona** técnicamente (dispara `i18n.changeLanguage`), pero se ve como si no cambiara nada por dos razones:

1. **Al recargar vuelve a español.** `src/i18n/index.ts` inicializa con `lng: "es"` fijo y nunca lee `detectStoredLanguage()`. Además la dirección RTL (para árabe) no se aplica en el primer render del servidor.
2. **La mayoría de las pantallas tienen texto en español hardcoded**, no pasan por `t(...)`. Solo la landing, auth, headers y algunas partes de app/host usan traducciones. Todo lo nuevo del MVP (detalle de cargador, reserva, sesión, pago, historial, QR del host, wallet, reviews, botones "Cargar demo", etc.) está en español fijo. Por eso la captura en AR sigue mostrando "CÓDIGO DE CHECK-IN", "SANTIAGO", "IMPRIME Y PEGA…".

## Alcance del arreglo (en 2 pasos)

### Paso 1 — Boot de idioma (ahora)
- `src/i18n/index.ts`: inicializar con el idioma guardado (`detectStoredLanguage()`), aplicar `dir=rtl` cuando toca, y exponer `applyLanguage` idempotente.
- `src/lib/client-boot.ts` / `__root.tsx`: llamar `applyLanguage(detectStoredLanguage())` al arrancar el cliente para que la elección persista entre recargas.
- Guardar también el idioma en `profiles.preferred_language` (ya se hace) y leerlo al iniciar sesión para sincronizar entre dispositivos.

### Paso 2 — Traducir las pantallas del MVP (ahora, en el mismo turno)
Ampliar `es.json` / `en.json` / `ar.json` con las claves faltantes y reemplazar strings hardcoded en:
- `AppHeader` (Historial, Reservas, Ingresos, Host↔Driver, cerrar sesión)
- `WalletBadge` (formato moneda)
- Detalle de cargador `app.chargers.$id`
- Reserva `app.reservations.$id` (navegar, cancelar, check-in, códigos)
- Sesión en vivo `app.sessions.$id` (kWh, %, detener, pagar)
- Pago `app.sessions.$id.pay` (resumen, review)
- Historial `app.history`
- Host: `host.index`, `host.new` (formulario alta), `host.reservations`, `host.earnings`, `host.chargers.$id.qr` (QR del check-in)
- Onboarding y mensajes de error de servidor visibles (los mantendré en español pero envueltos con clave para traducir después si se pide).

Formato RTL para AR: verificar que los layouts con `flex` y `space-x-*` no rompan (Tailwind ya soporta `rtl:` variants; se ajustarán los pocos casos que se vean mal, como el icono de "→" en el header).

## Respuestas a tus preguntas

### ¿Qué hace el código QR?
Es el **identificador físico único de cada cargador**. El host lo imprime y lo pega en su punto de carga (`/host/chargers/:id/qr`). Cuando el conductor llega con una reserva activa, escanea o escribe ese código en su reserva; el backend valida que el código corresponde exactamente al cargador reservado y **solo entonces inicia la sesión de carga** (crea la fila en `charging_sessions` y arranca el medidor).

Sirve para tres cosas:
1. **Prueba de presencia**: garantiza que el conductor está físicamente frente al cargador correcto (evita fraudes de "reservo pero no llego").
2. **Vincula la reserva a la sesión real** sin necesidad de hardware/OCPP: es el reemplazo simulado del "plug-in" que enviaría un cargador inteligente.
3. **Base para el pago**: sin check-in vía QR no hay sesión, y sin sesión no se ejecuta `simulate_payment`.

Cuando integremos hardware real (OCPP 1.6/2.0.1), el QR seguirá sirviendo para cargadores "tontos" o compartidos (garajes privados, comercios) donde no hay protocolo de red.

### ¿Cuándo puedes hacer pruebas reales?
Depende de qué entiendas por "real":

| Nivel | Qué se prueba | Estado |
|---|---|---|
| **A — Demo funcional** | Reservar, check-in QR, sesión simulada, wallet, reviews, multilenguaje | ✅ Listo hoy, publica y comparte el link |
| **B — Piloto con usuarios reales** | Hosts reales publicando, conductores reales reservando, pagos con tarjeta | Falta: pagos Stripe/Paddle, verificación de identidad host, políticas legales, dominio propio. **Estimado: 1–2 sprints** |
| **C — Carga real de vehículo** | Sesión conectada al cargador físico | Requiere integrar **OCPP** contra el cargador (o un adaptador tipo Monta/Ampeco). **Estimado: 3–6 semanas** por cada marca soportada + certificación |
| **D — Producción multi-país** | Facturación fiscal, KYC/AML, soporte, SLAs | **Estimado: 2–3 meses** adicionales |

Sugerencia: cuando termines de validar el flujo actual, activamos **pagos reales con Stripe** (nivel B) — es el siguiente salto de valor sin bloquearnos en hardware.

## Detalles técnicos

- Se añaden ~40 claves nuevas por locale.
- No se cambia lógica de negocio: solo strings y arranque de i18n.
- No se toca la base de datos.
- El QR ya se genera como `crypto.randomUUID()` en el trigger de `chargers`; no cambia.
