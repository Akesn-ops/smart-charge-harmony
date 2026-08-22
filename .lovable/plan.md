# Preparar ChargeLink para la demo con el stakeholder

Objetivo: poder abrir la app en la reunión y recorrer, sin sorpresas, el flujo completo de Conductor y de Host, con datos que se vean reales y con la posibilidad de reiniciar el escenario en un clic.

Nota sobre el "passcode": no hace falta ningún secreto externo. El reset de demo quedará protegido por sesión (solo el usuario autenticado puede reiniciar **sus propios** datos de demo), sin claves que haya que obtener en ningún proveedor.

## Impacto en la app que vas a publicar y monetizar
- Nada de esto es un camino sin salida: no se toca el esquema de negocio ni se bloquea la integración de pagos real (Stripe) más adelante.
- El sembrado y el reset operan **solo sobre los datos del usuario autenticado**; nunca borran ni alteran datos de otros usuarios.
- Todo el modo demo queda detrás de una bandera (`VITE_DEMO_MODE`): al publicar en producción se apaga y el botón "Reiniciar demo" desaparece, sin tocar código.
- El wallet simulado se mantiene como está; cuando decidas monetizar, se añade la pasarela real encima sin rehacer los flujos de reserva, carga ni liquidación.
- Los KPIs públicos exponen únicamente cifras agregadas (totales y promedios), nunca datos personales ni de facturación.


## Fase 1: Datos de demo y reset en un clic
- Función de servidor `seedDemoScenario()` que, para el usuario actual, deja un escenario coherente:
  - 6 cargadores en Santiago con nombres, precios y potencias realistas (host = usuario actual si entra como host).
  - Saldo de wallet suficiente y algunas transacciones históricas.
  - Una reserva `pending` (para mostrar la aprobación del host) y una sesión ya liquidada con reseña (para mostrar historial e ingresos).
- Función `resetDemoScenario()` que borra solo los datos del usuario actual y vuelve a sembrar.
- Botón discreto "Reiniciar demo" en el header, visible solo para el usuario autenticado, con confirmación.

## Fase 2: Pulido para el día de la demo
- Skeletons de carga en mapa, detalle de cargador, reservas y wallet (nada de pantallas en blanco).
- Botón "Abrir en Google Maps" desde la reserva y desde el detalle del cargador.
- Revisión móvil de las pantallas clave (el stakeholder probablemente mirará desde un teléfono).
- Estados vacíos con mensaje claro y una acción sugerida.

## Fase 3: Narrativa de negocio visible
- Sección pública "Network Pulse" en la landing con KPIs del marketplace: cargadores activos, energía entregada, sesiones completadas, ahorro estimado.
- En Host → Ingresos: gráfico simple de ingresos acumulados y desglose de comisión (10%) para hacer tangible el modelo de negocio.
- En Conductor → IA: mostrar de forma explícita el razonamiento de la recomendación (precio, distancia, potencia, disponibilidad), que es el diferenciador de la plataforma.

## Fase 4: Material de apoyo
- Documento breve con el guion de la demo paso a paso (5–7 minutos), en español e inglés.
- Cuentas de prueba sugeridas: una de conductor y una de host, para mostrar ambos lados en vivo.

## Detalles técnicos
- Todo el sembrado y el reset se hacen en server functions con `requireSupabaseAuth`, acotados a `auth.uid()`; sin nuevas tablas ni RLS abierta.
- Los KPIs públicos se leen con una server function pública y políticas `SELECT` a `anon` limitadas a columnas agregadas/no sensibles.
- Nuevos textos añadidos a `es.json`, `en.json` y `ar.json`, manteniendo el RTL.
- Sin pasarela de pago real en este ciclo: se sigue usando el wallet simulado.

## Entregable
Una demo de 5–7 minutos, reiniciable, que muestra el ecosistema conductor + host con datos creíbles, KPIs de red y la lógica de optimización con IA.
