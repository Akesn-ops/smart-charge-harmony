# Publicar ChargeLink para que tu amigo la pruebe

Recomendación honesta: publicar la app y enviar el link es mejor que una demo guiada, porque tu amigo la prueba solo y te da feedback real. El único riesgo es que entre y encuentre un mapa vacío, así que el trabajo se concentra en que la primera pantalla ya tenga contenido.

## Fase 1: Que nunca se vea vacía (lo imprescindible)
- Sembrado automático la primera vez que un usuario entra: 6 cargadores en Santiago con nombres, precios y potencias realistas, más saldo inicial en el wallet.
- Estados vacíos con mensaje claro y una acción sugerida en reservas, historial y wallet (en vez de espacios en blanco).
- Skeletons de carga en mapa, detalle de cargador y wallet, para que no aparezcan pantallas en blanco mientras carga.

## Fase 2: Que se entienda sin que tú expliques nada
- Mini onboarding de 3 pasos al entrar por primera vez: elige rol, explora el mapa, reserva y carga.
- Aviso visible de "modo demo": los pagos son simulados y la carga es una simulación, para que nadie se confunda.
- Botón "Abrir en Google Maps" desde la reserva y desde el detalle del cargador.
- Revisión móvil de las pantallas clave, porque lo va a abrir desde el teléfono.

## Fase 3: Publicar y compartir
- Revisar que el build esté limpio y correr el escaneo de seguridad antes de publicar.
- Publicar la app y entregarte el link público.
- Confirmar que registro, login con Google y cambio de idioma (ES/EN/AR) funcionan en el sitio publicado, no solo en la vista previa.

## Impacto en la app que vas a monetizar
- Nada de esto se descarta después: el sembrado inicial se apaga con una bandera cuando haya usuarios reales.
- No se toca el modelo de negocio ni se bloquea integrar pagos reales (Stripe) más adelante; el wallet simulado se mantiene como capa provisional.
- El sembrado solo afecta los datos del usuario que entra; nunca altera datos de otros usuarios.

## Detalles técnicos
- El sembrado corre en una server function con `requireSupabaseAuth`, acotada a `auth.uid()`, sin nuevas tablas ni RLS abierta.
- Los textos nuevos se añaden a `es.json`, `en.json` y `ar.json`, manteniendo el RTL en árabe.
- Metadatos de cada ruta (título y descripción) revisados antes de publicar, para que el link se vea bien al compartirlo.

## Entregable
Un link público que tu amigo puede abrir en su teléfono, registrarse y recorrer el flujo completo de conductor y de host sin encontrarse pantallas vacías ni necesitar explicaciones.
