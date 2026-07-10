
# ChargeLink MVP — Viaje completo del conductor (Chile)

Objetivo: demostrar una transacción de carga completa, desde que el conductor descubre un cargador hasta que ambos (conductor y host) se califican, con wallet simulado.

## Alcance de este sprint

- Mercado: **Chile** (CLP, conectores CCS2/Tipo 2/CHAdeMO). Líbano queda visible en i18n pero fuera del flujo transaccional.
- Pagos: **wallet interno simulado** (nada de Stripe/Paddle todavía).
- Roles activos: **Conductor + Host**. Admin queda para después.

## Flujo end-to-end a construir

```text
Conductor                                    Host
─────────                                    ────
1. Descubrir (mapa + filtros)
2. Recomendación IA
3. Detalle del cargador
4. Reservar (instantánea o programada) ───►  Ve reserva entrante
5. Navegar (deep link a Google/Apple Maps)
6. QR Check-in en el sitio           ◄────   Genera/valida QR del cargador
7. Iniciar sesión de carga
8. Estado en vivo (kWh, %, tiempo, costo)
9. Detener sesión
10. Pago simulado (débito wallet)    ────►   Payout simulado (crédito wallet)
11. Historial actualizado                    Historial actualizado
12. Reviews mutuos (5★ + texto)
```

## Cambios técnicos

**Base de datos (migración única)**
- `reservations`: añadir `status` (pending/confirmed/checked_in/completed/cancelled/no_show), `qr_token` (uuid), `scheduled_start`, `scheduled_end`.
- `charging_sessions`: añadir `status` (active/stopped/settled), `live_kwh`, `live_percent`, `started_at`, `stopped_at`, `final_cost`.
- `chargers`: añadir `qr_code` (uuid único por cargador).
- `reviews`: soportar review bidireccional (`author_role`: driver/host, `target_user_id`).
- Función RPC `simulate_payment(session_id)` que en una sola transacción: debita wallet conductor, credita wallet host (menos fee de plataforma 10%), inserta filas en `wallet_transactions` y `payments`, marca sesión `settled`.
- Realtime habilitado en `reservations` y `charging_sessions` para el host.

**Server functions nuevas** (`src/lib/reservations.functions.ts`, `sessions.functions.ts`, `reviews.functions.ts`)
- `createReservation`, `cancelReservation`, `hostConfirmReservation`.
- `checkInWithQr(qr_token)` → valida y crea `charging_session`.
- `startSession`, `tickSession` (simula kWh acumulados), `stopSession`.
- `settleSession` → llama a `simulate_payment`.
- `submitReview` (driver→host y host→driver).

**UI conductor** (`src/routes/_authenticated/app/*`)
- `chargers/$id` — detalle con fotos, precio, potencia, disponibilidad, reviews, botón Reservar.
- `reservations/$id` — estado de reserva, botón "Navegar", escáner QR.
- `sessions/$id` — dashboard en vivo (kWh, %, costo estimado, botón Stop).
- `sessions/$id/pay` — resumen + confirmar pago simulado.
- `history` — lista de sesiones pasadas con acceso a review.

**UI host** (`src/routes/_authenticated/host/*`)
- `reservations` — inbox en vivo de reservas entrantes (realtime).
- `chargers/$id/qr` — QR imprimible del cargador.
- `sessions/$id` — vista en vivo de sesión activa en su cargador.
- `earnings` — historial de payouts simulados.

**Componentes compartidos**
- `<QrCodeDisplay>` y `<QrScanner>` (usar `qrcode` + `html5-qrcode` o input manual del código para fallback sin cámara).
- `<LiveSessionMeter>` con polling/realtime.
- `<ReviewForm>` con estrellas + texto.
- `<WalletBadge>` en el header mostrando saldo.

**IA (ya existe, extender)**
- `recommendCharger` sigue igual.
- Nuevo: `estimateSessionCost({charger, batteryPercent, targetPercent})` para mostrar costo previo a reservar.

## Fuera de alcance (siguientes sprints)

- Pagos reales, KYC de hosts, precios dinámicos automáticos, panel admin, flotas, notificaciones push, app nativa, integración OCPP con hardware real, Líbano.

## Verificación

1. Seed de 8-10 cargadores en Santiago con hosts demo.
2. Recorrido manual: login como conductor → reservar → check-in QR → correr sesión simulada → pagar → review → verificar que el host ve el payout.
3. `bun run build` limpio.
