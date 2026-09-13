# Plan: corregir el mapa y la tipografía del acceso

## Objetivo
Eliminar el aviso “API KEY REQUIRED” del mapa y alinear la escritura de email y contraseña con la tipografía visual de ChargeLink.

## Cambios
- Sustituir la capa actual de CARTO, que está mostrando el aviso de clave, por una fuente de mapas sin clave y con atribución visible.
- Mantener el estilo oscuro Ocean Deep mediante el tratamiento visual existente, ajustándolo solo si hace falta para conservar calles y nombres legibles.
- Cambiar la tipografía de los campos de nombre, email y contraseña de `JetBrains Mono` a `DM Sans`, la fuente principal de la app.
- Conservar la tipografía técnica actual en etiquetas pequeñas y elementos informativos; el cambio se limita al texto que escribe el usuario.

## Verificación
- Confirmar en la vista previa que el mapa carga Santiago sin marcas de “API KEY REQUIRED”.
- Revisar que email, contraseña y nombre se vean coherentes, legibles y sin desbordes.
- Comprobar el acceso en escritorio y móvil, y validar que la compilación quede limpia.

## Alcance
No se modificarán autenticación, datos, rutas, idioma ni funcionamiento del planificador.
