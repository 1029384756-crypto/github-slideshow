# Burbuja de recordatorios · prototipo 1

Aplicación de escritorio (Electron) para un profesional que atiende por cita con Google Calendar y escribe a sus pacientes por WhatsApp. **Esta primera versión hace una sola cosa: recordarle a quién avisar para la sesión de mañana y dejarle el mensaje listo.**

## Qué hace

- **Una burbuja discreta**: un círculo blanco con aro negro y un punto negro al centro. Flota sobre las demás ventanas, no aparece en la barra de tareas y no le quita el foco a lo que se esté escribiendo. Se arrastra y recuerda su lugar.
- **Se aclara cuando el mouse pasa cerca** (a menos de 140 px) para no tapar lo que hay debajo. Si el mouse se queda encima unos 0,4 s, vuelve a verse sólida. Aun aclarada, se puede apretar.
- **Se deja atravesar**: si el mouse se queda **3 segundos** sobre la burbuja sin hacer clic, ella se aclara otra vez (es el aviso) y los clics pasan a lo que hay detrás (un botón, un enlace), sin abrir el panel ni moverse. Al sacar el mouse del círculo vuelve a responder normal. Un clic, un arrastre, un botón apretado o el panel abierto reinician la cuenta, así que nunca atraviesa en medio de un clic o un arrastre.
- **Sin globos ni números**: no muestra contadores, ni insignias, ni notificaciones de Windows, ni sonidos. No se abre nada solo, salvo que se encienda el panel del día (ver abajo).
- **Verde cuando hay algo por enviar**: la única señal es de color. Mientras haya recordatorios de mañana sin enviar (también los que se abrieron en WhatsApp pero aún no se confirmaron con «Sí, lo envié»), la parte blanca del logo se pinta del verde de WhatsApp (#25D366); el aro y el punto siguen negros. Cuando ya no queda ninguno, vuelve a blanco.
- **Panel** (al apretar la burbuja): solo lo que falta por hacer para mañana. Cada paciente trae su mensaje escrito y el botón **Enviar mensaje**, que abre WhatsApp en el chat de ese paciente con el texto ya puesto. **Él solo aprieta enviar**: la aplicación nunca manda nada sola. Abrir WhatsApp **no** marca el mensaje como enviado (la aplicación no puede saber si se apretó enviar): primero pregunta «¿Lo enviaste por WhatsApp?» y solo con «Sí, lo envié» queda marcado; con «No, todavía no» vuelve el botón. Cada tarjeta también trae «Editar paciente» (y «Corregir el número» después de abrir WhatsApp) para arreglar un número mal escrito.
  - **Lo ya enviado desaparece.** Al confirmar «Sí, lo envié», la tarjeta se va; cuando no queda ninguna, el panel solo dice «No hay recordatorios pendientes.» (la cabecera, Comentarios, Ajustes, Pacientes y Actualizar no cambian). Las sesiones de otros días no se muestran: aparecen el día anterior. Los eventos de mañana que no coinciden con ningún paciente se siguen viendo («Es un paciente» / «No es un paciente»), porque piden una decisión. Si hubo envíos, abajo queda un enlace chico **«Ver enviados (N)»**: muestra las tarjetas ya enviadas, con su hora, **«Reenviar»** y **«Deshacer»** (para corregir un envío marcado por error); «Ocultar enviados» las esconde, y al cerrar y abrir el panel vuelven a estar escondidas. Un mensaje que se está reenviando sigue a la vista, con su pregunta «¿Lo enviaste?», hasta que se responde.
  - **Un clic afuera lo oculta.** Con el panel abierto, un clic en cualquier otra ventana o en el escritorio lo oculta y queda solo la burbuja. No se oculta mientras hay una ventana de «Guardar» encima, ni cuando la propia aplicación abre WhatsApp o una carpeta (el panel espera ahí la respuesta a «¿Lo enviaste?»). Si el panel se abrió solo (aviso del día) y nadie lo ha tocado, no tiene cómo enterarse de un clic afuera: se cierra con la burbuja.
- **Panel del día** (viene **apagado**; se enciende en Ajustes con «Abrir el panel solo una vez al día»): a la hora elegida (por defecto 08:00), si hay mensajes pendientes para mañana, el panel se abre solo, sin quitarle el foco a lo que esté haciendo. Si el computador estaba apagado a esa hora, aparece al encenderlo.
- **Cada paciente con su país**: al registrar a un paciente se elige el país de su WhatsApp (Chile, Argentina, Uruguay, Estados Unidos…) y se escribe el número sin el código; el prefijo se agrega solo. Para un país que no esté en la lista, «Otro país» deja escribir el número completo con «+».
- **Se abre al encender el computador, pero solo si hay algo que recordar** (se puede apagar en Ajustes o con clic derecho en la burbuja). Al encender, la aplicación lee primero el calendario (que ya trae los próximos días) y **la burbuja no aparece** si no hay recordatorios de mañana por enviar; se queda oculta y atenta, y aparece sola apenas hay uno (por ejemplo, si se agrega una sesión después). Una vez que aparece, se queda. Si no se puede leer el calendario durante 10 minutos, aparece igual, para que el aviso de error no pase desapercibido. Con el acceso directo (o abriéndola a mano) siempre se ve, y también la primera vez, mientras no haya calendario configurado. Windows la abre con el argumento `--al-iniciar`, que es como la aplicación sabe que no la abrió una persona. Si todavía no hay internet al encender, reintenta solo a los 30 segundos, 1, 2 y 4 minutos.
- **Acceso directo**: el instalador deja «Burbuja de recordatorios» en el escritorio y en el menú Inicio. Con doble clic la abre; si ya estaba abierta, abre su panel.
- **Se cierra** con clic derecho en la burbuja → «Cerrar la burbuja», o en Ajustes → «Cerrar la burbuja».
- **Colores y letras de Formato Bruno**: tinta #141414 sobre blanco, terracota #B04A2A de acento, verde #2F6B4F y azul marino #1B2A4A de apoyo; Josefin Sans para títulos y botones, Lora para el texto. Bordes finos, esquinas casi rectas, sin sombras ni degradados. Las letras van incluidas en `src/renderer/fuentes/` (licencia OFL), así que no dependen de internet ni de que estén instaladas.
- **Comentarios para Bruno**: el botón «Comentarios» (arriba, junto a Ajustes) deja anotar lo que falla o lo que se quiere mejorar. Todo queda guardado con su fecha. Después, «Enviarle todo a Bruno por WhatsApp» abre WhatsApp con el chat de Bruno y las notas pendientes ya escritas; la aplicación pregunta «¿ya lo enviaste?» y recién ahí las deja marcadas como enviadas (nunca se borran). Así se puede mandar una vez por semana, o cuando haga falta, y las ya enviadas no se repiten.
- **Historial (volver atrás)**: la primera vez que se abre cada día, la aplicación guarda una copia de los pacientes, los mensajes ya enviados y los ajustes del recordatorio (60 días). En Ajustes → «Historial y copias» se puede volver a cualquier día, hacer una copia a mano, y antes de volver atrás se guarda cómo estaba todo por si fue un error. Volver atrás no toca el calendario ni los comentarios.
- **Exportar aplicación para Bruno**: Ajustes → «Exportar aplicación para Bruno» arma un solo archivo `.zip`, **sin datos de pacientes** (la aplicación, ajustes, comentarios y registro) o **con datos** (además los pacientes y todo el historial). La dirección secreta del calendario nunca va incluida. El archivo se adjunta a mano en WhatsApp (los enlaces de WhatsApp no pueden adjuntar archivos); la aplicación abre el chat con Bruno y muestra el archivo en su carpeta.
- **Registro de errores**: un cuaderno (`registro.txt`) con cuándo se abrió, la copia del día y los errores que hayan pasado, para poder ver qué falló. No anota nombres, teléfonos ni el texto de los comentarios. Va dentro de la exportación.
- **Lectura del calendario**: por la «dirección secreta en formato iCal» de Google Calendar. Solo lectura: no puede crear, mover ni borrar eventos. Entiende sesiones repetidas, días excluidos, sesiones movidas, canceladas y eventos de todo el día (estos últimos los ignora).

El mensaje por defecto es `Hola {nombre}, te recuerdo la sesión de mañana.` y se cambia en Ajustes. Marcadores disponibles: `{nombre}` (primer nombre), `{nombre_completo}`, `{cuando}` (de mañana, del lunes…) y `{hora}`.

## Qué NO hace (todavía)

Conteo de sesiones por paciente, deudas y pagos. Está todo en `../04-plan-tecnico.md`.

## Instalarla en Windows

El instalador es un solo archivo, `Instalar-Burbuja-de-recordatorios.exe` (unos 120 MB). Se instala para el usuario que lo abre, **sin pedir contraseña de administrador**, y al terminar abre la burbuja.

**Cómo conseguir el instalador.** No se puede armar desde Linux, así que lo arma un computador Windows de GitHub (el flujo `.github/workflows/instalador-windows.yml`). Se arma solo cada vez que cambia el código en la rama de desarrollo y tarda de 5 a 10 minutos. Al terminar queda en:

- **Descarga directa, sin cuenta de GitHub:** https://github.com/1029384756-crypto/github-slideshow/releases/download/ultima-version/Instalar-Burbuja-de-recordatorios.exe (página: https://github.com/1029384756-crypto/github-slideshow/releases/tag/ultima-version). Cada versión nueva reemplaza a la anterior.
- Además, en la pestaña **Actions** → la última ejecución de «Instalador de Windows» → **Artifacts** (viene dentro de un `.zip` y pide cuenta de GitHub).

Otra opción, en un computador con Windows y [Node.js](https://nodejs.org) 22: `cd proyecto-recordatorios-pacientes/app`, `npm install`, `npm run instalador`. El archivo queda en la carpeta `dist`.

**Aviso de Windows al abrirlo.** El instalador no está firmado (la firma es un servicio de pago), así que Windows muestra «Windows protegió su PC». Hay que apretar **Más información** → **Ejecutar de todas formas**. Pasa solo con este instalador; es normal en programas sin firma.

**Para quitarla**: Configuración de Windows → Aplicaciones → «Burbuja de recordatorios» → Desinstalar. Los datos (pacientes, ajustes) se conservan por si se vuelve a instalar.

## Primer uso

1. Al abrir por primera vez, la aplicación está en **modo demostración**: sesiones y pacientes de ejemplo, y el botón abre WhatsApp *sin destinatario*, así que nunca le llega nada a nadie.
2. **Ajustes → pegar la dirección secreta del calendario → Guardar.** Se saca de Google Calendar en el computador: rueda de configuración → Configuración → el calendario de las sesiones → «Integrar el calendario» → «Dirección secreta en formato iCal».
3. Elegir en Ajustes el **país que aparece primero** al agregar un paciente (por defecto Chile). Cada paciente puede tener otro. Si se quiere que el panel se abra solo cada mañana, encender ahí «Abrir el panel solo una vez al día».
4. Cuando aparezca una sesión de alguien sin registrar: **Es un paciente** → elegir el país → escribir el número → Guardar. Las sesiones de eso que no son pacientes se descartan con **No es un paciente**.

## Números de WhatsApp por país

El prefijo del país se agrega solo y los ceros de adelante se quitan (por ejemplo, en Uruguay `099 123 456` pasa a `+598 99 123 456`). Si se escribe el número con «+», ese país manda sobre el elegido.

**Argentina**: WhatsApp identifica los celulares como `54 9 + código de área + número`. La aplicación agrega el 9 si falta, y pide corregir si el número trae el 15 o dígitos de más (por ejemplo, `11 2345 6789`). Esta regla está probada con números inventados, pero **hay que confirmarla con un número argentino real**.

## Dónde guarda los datos

En la carpeta «Burbuja de recordatorios» de los datos de aplicaciones del usuario (Windows: `%APPDATA%\Burbuja de recordatorios`). No usa ningún servidor.

- `datos.json`: pacientes, teléfonos, ajustes, comentarios para Bruno y qué recordatorios ya se enviaron (se borran a los 30 días). No se guarda nada clínico.
- `historial/`: una copia por día (`AAAA-MM-DD.json`, hasta 60 días) y las copias manuales o de seguridad (hasta 20). Llevan pacientes y ajustes del recordatorio, nunca la dirección del calendario.
- `registro.txt`: el cuaderno de aperturas, copias y errores (hasta las últimas 1000 líneas).

La dirección secreta del calendario se cifra con el almacén seguro del sistema (Windows/Mac). Si el sistema no lo ofrece, queda en el archivo sin cifrar. Nunca se envía a las ventanas de la aplicación.

## Para quien desarrolla

```bash
cd proyecto-recordatorios-pacientes/app
npm install
npm start                 # la abre sin instalar (modo desarrollo); descarga Electron la primera vez
npm test                  # pruebas de la lógica
npm run instalador        # arma el .exe instalador (en Windows)
npm run probar-empaquetado   # arma solo la carpeta del programa para Windows, sin instalador
python3 build/generar-icono.py   # vuelve a dibujar el ícono (build/icon.ico) con Pillow
```

La lógica vive en `src/lib/` y no depende de la pantalla (`historial.js`, `mejoras.js`, `registro.js`, `exportar.js` y `zip.js` son lo de «Para Bruno»). El número de WhatsApp de Bruno **no está en el código** (el repositorio es público): Adriano lo escribe una sola vez en la aplicación (al enviar comentarios o en Ajustes › Para Bruno) y se guarda solo en su computador, en `datos.json`, sin entrar a las copias del historial ni a las exportaciones. `src/main.js` crea las ventanas, `src/renderer/` es lo que se ve, y `src/preload.js` es lo único que las ventanas pueden pedirle al programa. `build/poner-icono.js` le pone al `.exe` el logo y el nombre al empaquetar, sin necesitar Windows ni Wine. Con `npm start` no se registra nada en el sistema (ni el inicio automático).

Para ver cómo se ve sin instalar nada, ver `../vista-previa/`.

## Qué se probó y qué no

**Probado** en Linux con pantalla virtual, manejando la aplicación real (en desarrollo y ya empaquetada dentro de `app.asar`): abrir y cerrar el panel, enviar un mensaje (se comprobó el enlace exacto de WhatsApp, también para pacientes de Uruguay; que NO se marque como enviado hasta confirmarlo, y que la pregunta siga ahí si se cierra y abre el panel), corregir el número de un paciente desde la lista y desde la tarjeta (Chile, Argentina y países fuera de la lista), conectar un calendario local de prueba, registrar pacientes de distintos países, cerrar y reabrir para ver que todo se guardó, arrastrar la burbuja con un mouse real, que se aclare al acercarse, que a los 3 segundos quieta deje pasar el clic a una ventana de verdad que está detrás (y antes de los 3 s no), que vuelva a responder al salir y entrar, que un clic, un arrastre lento, un botón apretado o el panel abierto no se atraviesen, que un clic en otra ventana oculte el panel (con un gestor de ventanas, como en un escritorio) y uno dentro del panel o en la burbuja no, que lo enviado desaparezca del panel y vuelva con «Ver enviados» (Reenviar y Deshacer), que el panel se ubique bien en el centro y en las esquinas de la pantalla, el menú de clic derecho, que una segunda copia (doble clic en el acceso directo) abra el panel de la que ya corre, que el panel del día venga apagado y solo se abra si se enciende, que las letras Josefin Sans y Lora se carguen de verdad, y que se recupere sola cuando no hay internet al arrancar. De lo de «Para Bruno»: guardar comentarios, que sin el número de Bruno se pida primero, y que después WhatsApp se abra con ese número y solo con las notas pendientes, marcarlas como enviadas, la copia diaria, volver atrás (con la copia de seguridad previa), la exportación con y sin datos (el `.zip` se abre con otros programas y no lleva pacientes ni el calendario cuando no corresponde), y que los errores queden anotados en el registro sin datos de pacientes. También se comprobó que el `.exe` para Windows sale con el logo, el nombre y la versión correctos.

**Sin probar todavía** (no hay Windows aquí):
- **El instalador mismo.** El computador Windows de GitHub lo armó sin errores (dos ejecuciones seguidas), pero nadie lo ha abierto todavía: falta ver que se instale, cree el acceso directo y abra la burbuja.
- La burbuja en Windows: la transparencia, el flotar encima de todo y el no robar foco dependen del sistema.
- Abrir sola al encender el computador, y que se quede oculta si no hay nada que recordar (la lógica y el arranque con `--al-iniciar` se probaron en Linux; el registro de inicio de Windows con ese argumento solo se puede ver en un Windows real).
- Con un calendario real de Google (la prueba usó eventos con el mismo formato, armados a mano).
- El cifrado de la dirección con el almacén seguro (en la prueba no estaba disponible).
- Números reales de Argentina (ver arriba).
- Cómo se ve con pantallas de alta resolución o varios monitores.
- Los cuadros de «guardar archivo» de Windows al exportar (en las pruebas se guarda directo) y abrir WhatsApp Desktop con el chat de Bruno.
- Que la ventana circular de la burbuja se comporte igual en Windows que en la pantalla virtual de Linux (ahí se comprobó con el mouse real que las esquinas del cuadrado dejan pasar el clic).
