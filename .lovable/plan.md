# Plan: Endurecer el MVP conductor + host de ChargeLink

## Objetivo
Pasar del flujo demo a una experiencia operativa robusta para el piloto: reservas con horario real, gestión por parte del host, disponibilidad coherente del cargador, wallet recargable, favoritos, perfil del vehículo y notificaciones. Se mantiene el diseño Ocean Deep, el multilenguaje ES/EN/AR y el RTL para árabe.

## Alcance
Solo se endurecen los flujos existentes; **no** se activan pagos reales ni se construye el portal Admin en este ciclo.

## Fase 1: Reservas con horario real y gestión host
- En `app.chargers.$id.tsx` reemplazar la reserva instantánea de 1h por un selector de fecha/hora de inicio y fin.
- Validar conflictos en el servidor: una nueva reserva no debe solaparse con otra confirmada o en curso del mismo cargador.
- Cambiar `createReservation` para que el estado inicial sea `pending` en lugar de `confirmed`.
- Crear server functions `confirmReservation`, `rejectReservation` y `markNoShow` para que el host gestione cada reserva.
- En `host.reservations.tsx` añadir botones de acción según estado: confirmar, rechazar, marcar no-show.
- Actualizar la UI del conductor (`app.reservations.$id.tsx`) para reflejar el estado `pending` y permitir check-in solo cuando esté `confirmed`.
- Actualizar políticas RLS para que el host pueda modificar reservas de sus cargadores.

## Fase 2: Disponibilidad del cargador y perfil del conductor
- Añadir toggle de disponibilidad en `host.index.tsx` para que el host encienda/apague su cargador; cuando esté apagado no se pueden crear reservas.
- Crear ruta `/app/profile` para completar datos del vehículo (marca, modelo, batería en kWh, conector preferido) y guardarlos en `profiles`.
- Usar el perfil del vehículo en la recomendación IA (`app.index.tsx`) y para sugerir kWh por defecto en el detalle del cargador.
- Añadir favoritos: botón en `app.chargers.$id.tsx`, lista en `app.index.tsx` y opción de filtro; la tabla `favorites` ya existe, solo falta UI/RLS.

## Fase 3: Wallet recargable y transacciones
- Crear tabla `top_up_requests` (monto, estado, comprobante opcional) para que el conductor solicite recarga de saldo.
- Server function `requestTopUp` y, mientras no haya pasarela real, una función de admin/seed `approveTopUp` que acredite el saldo y registre la transacción.
- Añadir vista `/app/wallet` con saldo actual, botón de recarga e historial de transacciones.
- Mostrar el historial de transacciones en el perfil o en `/app/history`.

## Fase 4: Notificaciones y pulido UX
- Montar `<Toaster />` en `__root.tsx` y usar `sonner` para notificar: reserva creada, reserva confirmada/rechazada, sesión iniciada, pago exitoso.
- Añadir estados vacíos, skeletons de carga y mensajes de error amigables en las rutas principales.
- Añadir botón de "mi ubicación" en el mapa y abrir Google Maps desde la reserva.
- Revisar que todos los nuevos textos existan en `es.json`, `en.json` y `ar.json`, y que el layout RTL siga funcionando.

## Fase 5: Calidad y seguridad
- Validar todos los inputs nuevos con Zod en server functions.
- Asegurar que cada tabla nueva tenga GRANTs y RLS antes de que el frontend la use.
- Verificar build limpio (`bun run build`) y corregir cualquier hydration mismatch.
- Revisar que el cambio de idioma persista correctamente con las nuevas pantallas.

## Entregable
Un MVP operativo de conductor + host con reservas gestionadas, disponibilidad controlada, wallet recargable, favoritos y perfil de vehículo, listo para una prueba piloto con usuarios reales sin pasarela de pagos externa.
