# Acceder al documento que Ahmad adjuntó en el chat

## Contexto
Ahmad subió un documento como **adjunto del chat**, no al panel Files. Los adjuntos del chat no se guardan automáticamente en Files, por eso no aparece ahí y el agente (en esta sesión) tampoco lo ve. Ahmad ya puede entrar al proyecto. La opción elegida es que Ahmad **reenvíe el documento en este chat compartido**.

## Lo que debes hacer (tú, fuera del agente)
1. Pídele a Ahmad que adjunte de nuevo el documento en **este mismo chat** del proyecto ChargeLink Líbano.
2. Cuando llegue el adjunto, el agente lo detectará automáticamente.

## Plan de acción del agente (en cuanto llegue el adjunto)
1. **Leer el documento** con el parser (`document--parse_document`), preservando estructura, tablas e imágenes.
2. **Resumir / extraer** el contenido que necesites (texto, datos clave, imágenes).
3. **Guardar una copia en el panel Files** del proyecto (en `/mnt/documents`) para que quede disponible y persistente para todo el equipo, y entregarla como archivo descargable.
4. Confirmar que el archivo quedó accesible en Files y reportar el contenido relevante.

## Notas
- Si el documento es muy grande (>20 MB o >50 páginas), se procesarán las primeras 50 páginas; lo indicaremos.
- Si solo necesitas que esté en Files (sin que el agente lo procese), Ahmad también puede arrastrarlo directamente al panel Files del proyecto, lo cual es inmediato.
