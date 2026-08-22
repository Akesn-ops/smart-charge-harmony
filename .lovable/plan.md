# Unificar el nombre a "Chargelink"

Hoy el nombre aparece escrito como "ChargeLink" (con L mayúscula) en todo el proyecto. Lo dejo escrito de forma consistente como **Chargelink** en todo lo que ve el usuario.

## Qué cambia

- **Logo y encabezados**: el texto del logo y la cabecera de conductor/anfitrión.
- **Landing y autenticación**: portada, textos del hero, pantalla de inicio de sesión.
- **Títulos y descripciones de páginas** (lo que se ve al compartir el enlace en WhatsApp o Slack): las 15 pantallas internas más la portada.
- **Traducciones**: mismas correcciones en español, inglés y árabe.
- **Textos de apoyo**: banner de modo demo, guía "Cómo funciona", asistente de IA y avisos.

## Qué no cambia

- Datos, reservas, wallet ni cargadores ya creados.
- El enlace publicado actual (el slug de la URL se mantiene; si más adelante quieres renombrarlo, se hace al publicar).
- Diseño, colores y funcionalidad: es solo un cambio de texto.

## Detalle técnico

Reemplazo textual de `ChargeLink` por `Chargelink` en `src/` (componentes, rutas, `head()` y los tres archivos de traducción `src/i18n/locales/{es,en,ar}.json`), sin tocar migraciones ya aplicadas ni archivos generados. Luego verifico build limpio y reviso la portada en el preview.
