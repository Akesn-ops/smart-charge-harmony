Ajustar los componentes visuales de la landing y el logo para suavizar las esquinas e intensificar el icono de rayo.

**Cambios visuales**

1. **Logo**
   - Redondear el contenedor del icono a `rounded-2xl` (~10-12 px) para un toque suavemente ovalado.
   - Intensificar el rayo: aumentar el tamaño del icono `Zap`, subir el `strokeWidth` y/o añadir un glow sutil (drop-shadow eléctrico) para que el rayo sea más prominente.

2. **Selector de idiomas** (`LanguageSwitcher.tsx`)
   - Envolver los botones en un contenedor con `rounded-2xl` y borde sutil eléctrico.
   - Redondear ligeramente cada botón individual (`rounded-xl`) para que se perciba como un grupo compacto y moderno.

3. **Landing page** (`src/routes/index.tsx`)
   - **Badge CL · LB · GLOBAL**: aplicar `rounded-2xl` en lugar de bordes rectos.
   - **Botón "Soy conductor"**: aplicar `rounded-2xl` para mantener consistencia con el badge.
   - **Botón "Tengo un cargador"**: aplicar `rounded-2xl`.
   - **Panel "Live network"**: aplicar `rounded-2xl` al contenedor principal; las tarjetas internas (`Stat` y ejemplo) pueden mantenerse ligeramente redondeadas (`rounded-xl`) para no romper la jerarquía visual.

**Reglas de diseño aplicadas**
- Mantener la paleta actual (obsidiana negra + verde neón) y el sistema de tokens existente.
- No modificar arquitectura, rutas, backend, i18n ni funciones de servidor.
- Usar clases de Tailwind v4 (`rounded-xl`, `rounded-2xl`) con los valores del tema actual (`--radius-xl: 8px`, `--radius-2xl: 10px`); si se requiere un radio mayor, extender el tema con `--radius-3xl`.

**Verificación**
- Ejecutar `bun run build` para confirmar que el build sigue limpio.
- Revisar el preview para validar que los recuadros se ven levemente ovalados y el logo de rayo es más intenso.