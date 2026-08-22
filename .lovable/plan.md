# Publicar ChargeLink y compartir el link

Objetivo: dejar la app publicada en una URL pública que tu amigo (o el stakeholder) pueda abrir en su teléfono, registrarse y probar el flujo completo sin ayuda.

## Pasos

1. **Chequeo de seguridad previo**
   Ejecutar el escáner de seguridad y revisar si hay hallazgos críticos abiertos. Si aparece alguno, te lo muestro y decides antes de continuar (algunos espacios de trabajo bloquean la publicación con críticos pendientes).

2. **Verificación de metadatos y build**
   Confirmar que el build está limpio y que las páginas principales tienen título y descripción propios (para que el link se vea bien al compartirlo por WhatsApp o correo).

3. **Visibilidad pública**
   Revisar la configuración de publicación. Si está en "privado", el link pediría iniciar sesión en Lovable — hay que dejarla **pública** para que cualquiera con el link pueda entrar. Si hace falta cambiarla, te pediré aprobación.

4. **Publicar**
   Publicar el proyecto y entregarte la URL. La primera carga tarda alrededor de un minuto.

5. **Instrucciones para tu amigo**
   Te dejo un mensaje corto y listo para copiar y pegar: cómo registrarse, qué probar como conductor (buscar cargador → reservar → escanear QR → pagar con wallet) y qué probar como anfitrión (publicar cargador → imprimir QR → aprobar reservas), aclarando que los pagos y la carga son simulados.

## Detalles técnicos

- La red demo se siembra sola en el primer ingreso si el mapa está vacío, así que su cuenta nueva no verá pantallas en blanco.
- El modo demo se controla con la bandera `VITE_DEMO_MODE`; al pasar a cobros reales se desactiva sin tocar el resto de la app.
- Publicar no afecta la base de datos ni las reservas existentes; los cambios de backend ya están activos.
- El nombre de la URL (`.lovable.app`) se puede cambiar después, y también conectar un dominio propio desde la configuración del proyecto.

## Qué NO incluye

No se agregan funciones nuevas ni cambios de diseño en este paso: solo revisión, publicación y material para compartir.
