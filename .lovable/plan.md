# Corregir dirección visual: Neon Technical Grid (negro + verdes fuertes)

Se aplicó por error una variante amarilla brutalista. Vamos a reemplazar el sistema visual por la primera opción que elegiste: fondo negro profundo con acentos de verde neón, estética técnica tipo grid/HUD energético.

## Paleta y tokens (src/styles.css)

Reemplazar los tokens actuales (amarillo/negro) por:

- `--background`: negro obsidiana `oklch(0.13 0.01 160)`
- `--foreground`: blanco frío `oklch(0.97 0.01 160)`
- `--primary`: verde neón `oklch(0.85 0.22 145)` (tipo #38FFB0)
- `--primary-glow`: verde eléctrico `oklch(0.78 0.25 150)`
- `--accent`: verde ácido secundario `oklch(0.92 0.18 130)`
- `--muted` / `--card`: gris carbón `oklch(0.18 0.01 160)`
- `--border`: gris técnico `oklch(0.28 0.02 160)` con variante `--border-neon` verde translúcido
- `--gradient-primary`: linear-gradient de verde neón a verde profundo
- `--shadow-neon`: glow verde `0 0 40px color-mix(in oklab, var(--primary) 45%, transparent)`

## Estética y componentes

- Bordes finos (1px) en verde translúcido, esquinas rectas o radio muy pequeño (2–4px) — quitar los bordes gruesos negros brutalistas.
- Fondos con overlay de grid técnico sutil (líneas verdes al 6% de opacidad) como background pattern global.
- Tipografía: mantener **Space Grotesk** en headings, **JetBrains Mono** para datos/labels/HUD, **Inter** para cuerpo. Uppercase + tracking amplio en labels técnicos.
- Botones primarios: fondo verde neón sobre negro, glow sutil en hover, texto negro.
- Botones secundarios: outline verde sobre transparente.
- Cards: fondo carbón, borde verde 1px, hover con glow neón.
- Estado "AI activo" / disponibilidad: pulso verde.

## Archivos a modificar

- `src/styles.css` — tokens, gradientes, sombras, fondo grid.
- `src/components/AppHeader.tsx` — recolorear a paleta neón.
- `src/components/Logo.tsx` — trazo verde neón sobre negro.
- `src/components/ChargerMap.tsx` — marcadores y popups en verde neón; tile filter oscuro.
- `src/components/LanguageSwitcher.tsx` — variante dark neón.
- `src/routes/index.tsx` (landing) — hero negro con grid, headline con verde de acento, CTA neón.
- `src/routes/auth.tsx` — formulario sobre fondo carbón, inputs con borde verde tenue.
- `src/routes/_authenticated/onboarding.tsx` — cards de rol con acento neón.
- `src/routes/_authenticated/app.index.tsx`, `app.ai.tsx` — panel driver con HUD verde.
- `src/routes/_authenticated/host.index.tsx`, `host.new.tsx` — dashboard host con KPIs verdes.
- `src/routes/__root.tsx` — meta theme-color negro; asegurar fuentes ya cargadas.

## Fuera de alcance

- No se cambia la arquitectura, rutas, backend, IA, i18n ni lógica de negocio.
- No se toca el schema de Supabase ni las server functions.
- Solo capa visual y tokens.

## Validación

1. Build limpio (`build:dev`).
2. Revisar en preview: landing, `/auth`, `/onboarding`, `/app`, `/app/ai`, `/host`, `/host/new`.
3. Confirmar contraste AA de texto sobre negro y sobre verde neón.
4. RTL (árabe) sigue funcionando: solo cambian colores, no layout.

¿Apruebas para implementar?
