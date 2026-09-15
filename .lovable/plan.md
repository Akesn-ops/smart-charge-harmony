# Dividir ChargeLink en dos proyectos: Chile y Líbano

Objetivo: mantener el proyecto actual en este workspace enfocado solo en Chile, y tener una copia independiente en un workspace nuevo enfocada solo en Líbano, para colaborar con otros socios.

## Paso 1 — Crear la copia (antes de tocar nada)

Recomendado: **Remix**. Crea un proyecto nuevo con el mismo código, pero con su propia base de datos, usuarios y publicación. Nada de lo que hagas en uno afecta al otro.

1. En el panel de proyectos, clic derecho sobre ChargeLink → **Remix**. Nómbralo "ChargeLink Líbano".
2. Crea el nuevo workspace de colaboración (Configuración → nuevo workspace; requiere su propia suscripción).
3. Mueve el remix al nuevo workspace: clic derecho en el proyecto → **Move to workspace**.
4. Invita a los socios en ese workspace: Configuración → **People** (Viewer / Editor / Admin / Owner). Si solo quieres darles acceso a un proyecto, usa el botón **Share** dentro del proyecto.
5. Renombra este proyecto a "ChargeLink Chile".

Importante: cada copia tiene su propia base de datos vacía de datos del otro país. Los cargadores, usuarios y saldos no se copian; se siembran de nuevo con los datos demo de cada país.

## Paso 2 — Especializar cada copia

Hoy la app soporta ambos países en paralelo (selector CL/LB en el mapa, en el alta de cargador y en el perfil). En cada copia se define un solo país y se elimina esa elección:

Copia Chile (este proyecto)
- País fijo Chile, moneda CLP, ciudades chilenas, idioma por defecto Español (Inglés disponible).
- Se quita el selector de país y las ciudades/precios de referencia de Líbano.

Copia Líbano (workspace nuevo)
- País fijo Líbano, moneda USD, ciudades libanesas (Beirut y alrededores), idioma por defecto Árabe con RTL (Inglés disponible).
- Se quita el selector de país y todo lo referido a Chile; datos demo y precios de referencia locales.

Esto se hace en cada proyecto por separado, con una instrucción sencilla en su propio chat ("deja esta app solo para Chile / solo para Líbano").

## Paso 3 — Trabajar de forma estructurada en el workspace nuevo

Capacidades de Lovable que conviene usar desde el inicio:

- **Modo Plan**: para cada nueva funcionalidad, pedir primero el plan y aprobarlo. Evita retrabajo.
- **Borradores (Drafts)**: versiones paralelas del proyecto con su propio chat. Ideal para probar un rediseño o una funcionalidad de riesgo sin tocar la app principal, y compararlas antes de aceptar una.
- **Equipos de agentes**: dentro de una misma petición grande, el trabajo se reparte en subtareas paralelas (investigación, backend, pantallas). Tú lo activas simplemente pidiendo tareas amplias y aprobando el plan; combinado con borradores, permite explorar dos direcciones al mismo tiempo.
- **Conocimiento y memoria del proyecto**: en Configuración → Knowledge, deja escritas las reglas del proyecto (país, moneda, idiomas, estilo visual, "by 4Vision" en el pie). Todos los colaboradores y el agente las respetan.
- **Comentarios sobre la vista previa**: los socios pueden marcar puntos de la pantalla y comentar; esos comentarios llegan al chat como tareas.
- **Colaboración**: roles por workspace (People) o por proyecto (Share). Los créditos se consumen del workspace dueño del proyecto.
- **Referencias entre proyectos**: escribiendo `@` en el chat puedes apuntar al otro proyecto para reutilizar una pantalla o un componente ya resuelto, sin copiar todo a mano.
- **Plantillas**: puedes marcar un proyecto como plantilla para arrancar futuros países desde una base probada (planes Business/Enterprise).
- **Backend por proyecto**: cada copia tiene su propia base de datos, autenticación, almacenamiento y secretos; también su propio dominio y su propia publicación.
- **Analítica y SEO**: cada proyecto tiene sus métricas de visitas y sus herramientas de posicionamiento por separado, lo que permite medir Chile y Líbano de forma independiente.
- **Pagos reales**: cuando pasemos de pagos simulados a reales, cada país se conecta con su propia cuenta de cobro.

## Recomendación de flujo de trabajo continuo

1. Toda mejora que sirva a los dos países: hazla primero en un proyecto, revísala, y luego pídela en el otro referenciando el primero con `@`.
2. Toda mejora específica de un país: solo en su proyecto.
3. Antes de invitar a los socios, deja el proyecto de Líbano ya especializado y publicado, para que su primera impresión sea la app funcionando.

## Detalles técnicos

- Remix duplica el código fuente; el backend (Supabase gestionado por Lovable Cloud) se aprovisiona nuevo y vacío, incluidos usuarios y secretos. Las migraciones del esquema sí viajan con el código.
- Puntos a especializar por país: `src/routes/_authenticated/app.index.tsx` (selector CL/LB y filtros), `src/routes/_authenticated/host.new.tsx` (país, ciudad, moneda, precio de referencia), `src/routes/_authenticated/app.profile.tsx`, `src/routes/index.tsx` (landing), `src/lib/demo-network.ts` (cargadores demo) y el idioma por defecto en `src/i18n/index.ts`.
- Los tres idiomas se conservan en ambas copias; solo cambia el idioma inicial y el orden del selector.
- La publicación y el dominio son independientes por proyecto; el enlace actual seguirá sirviendo a la copia de Chile.

## Qué hago yo ahora

El remix, la creación del workspace y las invitaciones se hacen desde la interfaz (no puedo ejecutarlos por ti). Una vez creada la copia, en este proyecto aplico la especialización a Chile, y en el chat del proyecto nuevo aplicas la de Líbano.
