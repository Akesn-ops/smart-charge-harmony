# Plan: Rediseño ChargeLink a "Ocean Deep"

## Objetivo
Aplicar el nuevo lenguaje visual elegido (paleta Ocean Deep, tipografía Space Grotesk + DM Sans, hero minimalista con grid y tarjeta de red) a todo el producto, empezando por el landing y el chrome global, sin perder funcionalidad ni multilenguaje ES/EN/AR.

## Fase 1: Fundamentos de diseño
- Actualizar `src/styles.css` con tokens Ocean Deep:
  - Background `#0c2340`, surface `#081b33`, foreground blanco suave.
  - Acentos `#5cbdb9` (teal claro) y `#2d8a9e` (teal medio).
  - Tipografía Space Grotesk para display, DM Sans para cuerpo.
  - Fondo de grid sutil + glow radial azul.
  - Radios más suaves (`rounded-2xl`/`rounded-3xl`) y sombras azules contenidas.
- Cargar fuentes via `<link>` en `src/routes/__root.tsx` (no `@import` remoto en CSS).
- Reemplazar utilidades `brut`/`brut-lg`/`brut-inset` por variantes con bordes blancos/bordes teal y backdrop-blur.

## Fase 2: Componentes globales
- `Logo.tsx`: mantener el rayo como identidad, pero con fondo teal `#5cbdb9` sobre azul oscuro, recuadro `rounded-2xl`, tipografía Space Grotesk.
- `AppHeader.tsx`: fondo `bg-background/85 backdrop-blur`, borde inferior sutil, links con hover teal, switch de rol con estilo pill secundario.
- `LanguageSwitcher.tsx`: contenedor pill con borde, botones `rounded-xl`, corregir el hydration mismatch (renderizar siempre el idioma por defecto en SSR y aplicar el guardado solo en cliente/useEffect).
- `WalletBadge.tsx`: adaptar a nuevos tokens, pill con icono y saldo.

## Fase 3: Landing (`src/routes/index.tsx`)
- Reconstruir el hero según la dirección elegida:
  - Badge "Live network" con pulso teal.
  - Título grande con acento teal en "EV".
  - Subtítulo en teal medio.
  - Dos botones: primario teal, secundario outline.
  - Tarjeta derecha con "Estaciones Activas", lista de estaciones, mini gráfico de barras.
- Aplicar el mismo tratamiento a las secciones How it works, Host CTA y footer.
- Preservar todas las claves de i18n existentes.

## Fase 4: Aplicación del conductor y del host
- Aplicar el nuevo chrome y tokens a las pantallas principales sin reescribir la lógica:
  - `app.index.tsx`, `app.chargers.$id.tsx`, `app.reservations.$id.tsx`, `app.sessions.$id.tsx`, `app.sessions.$id.pay.tsx`, `app.history.tsx`, `app.ai.tsx`.
  - `host.index.tsx`, `host.new.tsx`, `host.reservations.tsx`, `host.earnings.tsx`, `host.chargers.$id.qr.tsx`.
  - `onboarding.tsx`, `auth.tsx`.
- Reemplazar clases hardcodeadas del sistema anterior (`text-electric`, `bg-electric`, `text-ink`, etc.) por tokens semánticos del nuevo tema.
- Ajustar `ChargerMap.tsx` para que los marcadores y tiles del mapa usen tonos azules/teal en lugar de verde neón.

## Fase 5: Corrección técnica
- Resolver el hydration mismatch del `LanguageSwitcher` (diferencia entre SSR y cliente por localStorage).
- Verificar build limpio y sin errores de Tailwind v4.
- Revisar que el modo RTL para árabe siga funcionando con los nuevos estilos.

## Entregable
Una app visualmente coherente en paleta Ocean Deep, moderna y elegante, lista para seguir iterando sobre funcionalidad.
