
# ChargeLink — MVP Plan (Conductor + Host)

Plataforma web (PWA responsiva, instalable) para marketplace de puntos de carga EV. Foco Chile y Líbano. Multi-idioma ES / EN / AR con soporte RTL. Backend real con Lovable Cloud + Lovable AI. Pagos simulados (Stripe/Mercado Pago en fase 2). Wrapper nativo (Capacitor/Flutter) queda fuera de Lovable, más adelante.

## Arquitectura de producto

Un solo dominio, un solo código base, dos experiencias diferenciadas por rol:
- `/` — Landing marketing multilingüe.
- `/app/*` — App del **Conductor** (Driver).
- `/host/*` — App del **Host** (dueño de cargador).
- `/admin/*` — reservado, esqueleto vacío para fase 2.

El rol se determina por el usuario autenticado (tabla `user_roles`) y controla la navegación por defecto tras login.

```text
┌─────────────────────────────────────────────────────────┐
│  Landing (ES/EN/AR)  →  Sign up  →  Elegir rol         │
│                        (Driver / Host)                  │
└──────────────┬─────────────────────┬───────────────────┘
               ▼                     ▼
        /app  (Driver PWA)     /host (Host PWA)
```

## Alcance MVP — Conductor (`/app`)

- **Mapa inteligente** con marcadores de cargadores (Leaflet + OpenStreetMap, sin API key).
- **Filtros**: tipo de conector (Type 2, CCS, CHAdeMO, NACS, Tesla), potencia (AC/DC/rápida/ultra), precio, disponibilidad, distancia.
- **Detalle del cargador**: fotos, precio/kWh, potencia, horarios, reseñas, host.
- **Reserva inmediata y planificada** con slot horario.
- **Recomendación IA**: "el mejor cargador para ti ahora" — considera batería restante, distancia, precio, tiempo de espera, potencia. Explicación en lenguaje natural.
- **Asistente conversacional** (Lovable AI) — chat: "necesito cargar rumbo a Valparaíso con 30% de batería".
- **Sesión de carga**: check-in con código, timer, kWh estimados, check-out.
- **Pago simulado** — flujo completo con confirmación, comprobante, historial.
- **Wallet virtual** con saldo demo y transacciones.
- **Favoritos, historial, reseñas** (rating + foto opcional).
- **Perfil**: vehículo (marca, modelo, capacidad kWh, conector), preferencias.

## Alcance MVP — Host (`/host`)

- **Dashboard**: ingresos del mes, sesiones, ocupación, rating promedio.
- **Alta/edición de cargadores**: ubicación en mapa, tipo, potencia, precio, fotos, horarios, reglas de acceso (público / vecinos / privado).
- **Calendario de disponibilidad** y bloqueo de slots.
- **Precios dinámicos** (sugeridos por IA según demanda prevista) — el host acepta o ajusta.
- **Reservas entrantes**: aceptar, ver conductor, chat.
- **Historial de sesiones** y comprobantes.
- **Predicción de ingresos IA** (proyección 30 días).

## Multi-idioma ES / EN / AR + RTL

- `i18next` + `react-i18next` con 3 archivos de traducción (`es.json`, `en.json`, `ar.json`).
- Selector de idioma en el header y persistido por usuario en DB.
- Al elegir `ar`: `document.documentElement.dir = "rtl"` y `lang = "ar"` (aplicado en `useEffect`, no en SSR, para evitar mismatch).
- Tailwind con utilidades logical (`ms-*`, `me-*`, `ps-*`, `pe-*`) para que el layout funcione en ambos sentidos.
- Fuente compatible con árabe (ej. `@fontsource/cairo` para AR, `@fontsource/inter` para ES/EN).
- Formateo de números, monedas (CLP, USD, LBP) y fechas con `Intl`.

## Backend — Lovable Cloud

Se activa Lovable Cloud al iniciar el build.

**Auth**: email/password + Google. Password HIBP activado.

**Tablas principales** (todas con RLS y GRANTs correctos):

- `profiles` — datos del usuario, idioma preferido, país, vehículo.
- `user_roles` — enum `app_role` (`driver`, `host`, `admin`) — tabla separada por seguridad, función `has_role()` SECURITY DEFINER.
- `chargers` — host_id, ubicación (lat/lng), tipo conector, potencia_kw, precio_kwh, moneda, país, visibilidad, horarios, fotos.
- `charger_photos` — storage bucket público.
- `availability_slots` — bloqueos manuales del host.
- `reservations` — driver_id, charger_id, start_at, end_at, estado.
- `charging_sessions` — reservation_id, kwh, duración, monto, estado.
- `payments` — session_id, monto, moneda, método (`simulated`), estado.
- `reviews` — session_id, rating 1-5, comentario, foto.
- `wallets` + `wallet_transactions` — saldo demo.
- `favorites` — driver_id + charger_id.
- `messages` — chat 1:1 entre driver y host por reserva.
- `pricing_suggestions` — sugerencias IA para hosts.

**RLS por rol**: conductor ve chargers públicos + sus datos; host ve/edita solo lo propio; reseñas públicas.

## Inteligencia artificial (Lovable AI Gateway)

Server functions (`createServerFn`) que llaman a `openai/gpt-5.5`:

1. **`recommendCharger`** — ubicación + batería + preferencias → top 3 con explicación.
2. **`chatAssistant`** — chat streaming para el conductor.
3. **`suggestDynamicPrice`** — sugiere precio óptimo al host.
4. **`forecastRevenue`** — proyección 30 días.
5. **`predictAvailability`** — probabilidad de estar libre en X horas.

Todo server-side, `LOVABLE_API_KEY` nunca al cliente. Manejo explícito de 429/402.

## Pagos (simulados)

- Wallet virtual con crédito demo al registrarse.
- Flujo completo: método → confirmación → animación → comprobante → historial.
- Adapter pattern en server function `processPayment` para enchufar Stripe/Mercado Pago después sin refactor.

## Stack técnico

- **TanStack Start + React 19 + Vite 7** (ya configurado).
- **Tailwind v4** — design system semántico en `src/styles.css` (tokens oklch).
- **Mapa**: Leaflet + React-Leaflet + OpenStreetMap (sin API key), cargado con `React.lazy` + `<ClientOnly>` por tocar `window`.
- **Datos**: TanStack Query + loaders con `ensureQueryData` / `useSuspenseQuery`.
- **UI**: shadcn/ui, lucide-react.
- **i18n**: `i18next` + `react-i18next`.
- **Backend**: Lovable Cloud (Supabase gestionado) + server functions.
- **IA**: Lovable AI Gateway (`openai/gpt-5.5`).

## Diseño visual

- **Identidad**: "ChargeLink" — energía, confianza, movimiento. Verde eléctrico + azul profundo.
- **Estética**: minimalista tipo Tesla / Airbnb — espacio, tipografía grande, tarjetas suaves.
- **Componentes clave**: mapa full-screen con bottom-sheet (móvil), split-view (desktop); filtros como chips; confirmación de reserva animada.
- **Dark mode** por defecto en la app; claro en el landing.
- Antes de programar UI, generaré **3 direcciones de diseño** con `create_directions` y eliges una.

## Roadmap post-MVP

- Fase 2: Admin portal, pagos reales (Stripe/Mercado Pago), notificaciones push, reportes.
- Fase 3: API pública, white-label, flotas, gamificación, referidos.
- Fase 4: Wrapper nativo (Capacitor sobre esta PWA, o Flutter separado).

## Entrega en esta iteración

1. Activar Lovable Cloud + Lovable AI.
2. Configurar i18n ES/EN/AR con RTL.
3. Generar 3 direcciones de diseño — eliges una.
4. Landing multilingüe + auth + selección de rol.
5. App Conductor: mapa, filtros, detalle, reserva, sesión, pago simulado, historial, IA (recomendación + chat).
6. App Host: dashboard, alta de cargador, calendario, reservas, IA de precios/ingresos.
7. Seed de datos demo (cargadores en Santiago y Beirut).

## Preguntas abiertas (podemos decidir sobre la marcha)

- ¿Confirmas el nombre "ChargeLink" o prefieres otro?
- ¿Tienes colores/tipografía de marca, o defines tras ver las 3 direcciones?
