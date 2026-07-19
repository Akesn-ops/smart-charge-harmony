## Fix: contraste del texto "Precio sugerido por IA"

**Problema:** En `src/routes/_authenticated/host.new.tsx`, el resultado del sugeridor de precio se renderiza con `text-background` sobre un contenedor `bg-ink` (`brut-inset bg-ink p-3`). En el tema oscuro actual, `background` e `ink` son casi el mismo negro → texto invisible.

**Cambio (solo presentación):**
- En `src/routes/_authenticated/host.new.tsx` (línea ~131), cambiar la clase del `<p>` que muestra `priceSuggestion.data.text` de `text-background` a `text-electric` (verde neón, alto contraste con el fondo ink y coherente con el resto de acentos IA de la app).
- Aumentar levemente el tamaño/peso para lectura cómoda: `font-mono text-sm font-semibold`.

No se toca lógica, backend, ni el prompt de IA. Solo estilos del bloque de resultado.
