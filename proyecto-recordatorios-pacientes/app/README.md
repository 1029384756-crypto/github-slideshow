# Burbuja de recordatorios · prototipo 1

Aplicación de escritorio (Electron) para un profesional que atiende por cita con Google Calendar y escribe a sus pacientes por WhatsApp. **Esta primera versión hace una sola cosa: recordarle a quién avisar para la sesión de mañana y dejarle el mensaje listo.**

## Qué hace

- **Burbuja flotante**: un cuadrado con un cuadradito al centro, siempre por encima de las demás ventanas, que no aparece en la barra de tareas y no le quita el foco a lo que esté escribiendo. Se arrastra y recuerda su lugar.
- **Se aclara cuando el mouse pasa cerca** (a menos de 140 px) para no tapar lo que hay debajo. Si el mouse se queda encima unos 0,4 s, vuelve a verse sólida. Aun aclarada, se puede apretar.
- **Número rojo** en la burbuja: cuántos mensajes de mañana faltan por enviar.
- **Panel** (al apretar la burbuja): las sesiones de mañana y de los próximos 7 días. Cada paciente trae su mensaje escrito y el botón **Enviar mensaje**, que abre WhatsApp en el chat de ese paciente con el texto ya puesto. **Él solo aprieta enviar**: la aplicación nunca manda nada sola.
- **Aviso del día**: a la hora elegida (por defecto 08:00), si hay mensajes pendientes para mañana, el panel se abre solo, sin robarle el foco. Si el computador estaba apagado a esa hora, aparece al encenderlo.
- **Pacientes**: se registran la primera vez que aparecen en el calendario (botón «Es un paciente»). Se guarda nombre, WhatsApp y cómo aparece escrito en el calendario.
- **Lectura del calendario**: por la «dirección secreta en formato iCal» de Google Calendar. Solo lectura: no puede crear, mover ni borrar eventos. Entiende sesiones repetidas, días excluidos, sesiones movidas, canceladas y eventos de todo el día (estos últimos los ignora).

El mensaje por defecto es `Hola {nombre}, te recuerdo la sesión de mañana.` y se cambia en Ajustes. Marcadores disponibles: `{nombre}` (primer nombre), `{nombre_completo}`, `{cuando}` (de mañana, del lunes…) y `{hora}`.

## Qué NO hace (todavía)

Conteo de sesiones por paciente, deudas y pagos, historial de mensajes, instalador de un solo clic. Está todo en `../04-plan-tecnico.md`.

## Cómo probarla

Hace falta [Node.js](https://nodejs.org) 20 o más nuevo.

```bash
cd proyecto-recordatorios-pacientes/app
npm install      # la primera vez descarga Electron (unos 100 MB)
npm start
```

Sin calendario conectado arranca en **modo demostración**: sesiones y pacientes de ejemplo, y el botón abre WhatsApp *sin destinatario*, así que nunca le llega nada a nadie.

Para usarla de verdad: **Ajustes → pegar la dirección secreta del calendario → Guardar**. La dirección se saca de Google Calendar (en el computador): rueda de configuración → Configuración → elegir el calendario de las sesiones → «Integrar el calendario» → «Dirección secreta en formato iCal».

Para quitar el modo demostración alcanza con conectar el calendario. Para ver la vista previa sin instalar nada, ver `../vista-previa/`.

## Dónde guarda los datos

En un solo archivo, `datos.json`, dentro de la carpeta «Burbuja de recordatorios» de los datos de aplicaciones del usuario (Windows: `%APPDATA%\Burbuja de recordatorios`; Mac: `~/Library/Application Support/Burbuja de recordatorios`). No usa ningún servidor. Guarda pacientes, teléfonos, ajustes y qué recordatorios ya se enviaron (se borran a los 30 días).

La dirección secreta del calendario se cifra con el almacén seguro del sistema (Windows/Mac). Si el sistema no lo ofrece, queda en el archivo sin cifrar. Nunca se envía a las ventanas de la aplicación.

## Pruebas

```bash
npm test         # 47 pruebas de la lógica (teléfonos, mensajes, calendario, datos)
```

La lógica vive en `src/lib/` y no depende de la pantalla. `src/main.js` crea las ventanas, `src/renderer/` es lo que se ve, y `src/preload.js` es lo único que las ventanas pueden pedirle al programa.

## Qué se probó y qué no

**Probado** en Linux con pantalla virtual, manejando la aplicación real: abrir y cerrar el panel, enviar un mensaje (se comprobó el enlace exacto de WhatsApp), conectar un calendario local de prueba, registrar un paciente, cerrar y reabrir para ver que todo se guardó, arrastrar la burbuja con un mouse real, que se aclare al acercarse, y que el panel se ubique bien en el centro y en las esquinas de la pantalla.

**Sin probar todavía:**
- En Windows y Mac. La transparencia, el estar siempre encima y el no robar foco dependen del sistema.
- Con un calendario real de Google (la prueba usó eventos con el mismo formato, pero armados a mano).
- El cifrado de la dirección con el almacén seguro (en la prueba no estaba disponible).
- Abrir sola al encender el computador: solo actúa en la versión instalada, no con `npm start`.
- Cómo se ve con pantallas de alta resolución o varios monitores.
