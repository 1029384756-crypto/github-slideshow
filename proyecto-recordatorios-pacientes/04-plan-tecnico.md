# Plan técnico

## Tecnología propuesta

**Electron** (aplicación de escritorio hecha con HTML, CSS y JavaScript). Funciona en Windows y Mac con el mismo código y permite lo que esta aplicación necesita:

| Necesidad | Cómo se logra |
|---|---|
| Ventana sin marco, flotante, siempre encima | `frame: false`, `transparent: true`, `alwaysOnTop: true`, `skipTaskbar: true` |
| Arrastrable y que recuerde su posición | Arrastre desde la propia burbuja; la posición se guarda en un archivo local |
| Transparente cuando el mouse se acerca | El proceso principal consulta la posición del cursor con `screen.getCursorScreenPoint()` y cambia la opacidad con `win.setOpacity()` (funciona aunque la burbuja no tenga el foco) |
| Abrir solo al encender el computador | `app.setLoginItemSettings({ openAtLogin: true })` |
| Aviso al empezar el día | Un temporizador interno y, además, una revisión cada vez que se abre la aplicación |
| Abrir el enlace de WhatsApp | `shell.openExternal(url)` |
| Instalador | `electron-builder` genera un `.exe` (Windows) o `.dmg` (Mac) |

Como solo lo usa una persona y no se publica en ninguna tienda, Windows o Mac mostrarán una advertencia de «programa no reconocido» la primera vez. Se puede aceptar sin problema.

## Cómo se conecta con Google Calendar

Hay dos opciones y la diferencia importa:

| | **Opción 1. Dirección secreta iCal** | **Opción 2. Inicio de sesión con Google (OAuth, solo lectura)** |
|---|---|---|
| Qué es | Una URL privada que Google da para cada calendario. Se pega una sola vez en la aplicación. | Él inicia sesión con su cuenta y autoriza el permiso `calendar.readonly`. |
| Dónde se obtiene | Google Calendar → Configuración del calendario → **Integrar el calendario** → «Dirección secreta en formato iCal» | Hay que crear un proyecto en Google Cloud y credenciales OAuth. |
| Dificultad | Baja | Media-alta |
| Frescura de los datos | Google puede tardar un rato en reflejar cambios recientes | Casi inmediata |
| Caducidad | No caduca (salvo que la regenere) | Mientras la aplicación de Google esté en modo «prueba», la sesión **caduca cada 7 días** y hay que volver a iniciar sesión. Para evitarlo hay que publicarla en producción, y Google muestra un aviso de «aplicación no verificada» que él debe aceptar. |
| Riesgo | Quien tenga la URL puede leer ese calendario. Se guarda solo en su computador y se puede regenerar. | Menor: se puede revocar desde su cuenta de Google. |

**Propuesta:** empezar con la **Opción 1**, que es la más simple y no depende de ninguna cuenta de desarrollador. Pasar a la Opción 2 solo si la demora de actualización le molesta.

En ambos casos la aplicación **solo lee**. No puede crear, mover ni borrar eventos.

## El enlace de WhatsApp

Formato: `https://wa.me/<número>?text=<texto>`

- El número va en formato internacional, solo dígitos: sin `+`, sin espacios, sin guiones y sin ceros iniciales.
  Ejemplo Chile: `+56 9 1234 5678` → `56912345678`. Ejemplo España: `+34 612 345 678` → `34612345678`.
- El texto va codificado para URL (espacios, tildes, signos). Se usa `encodeURIComponent`.
- La aplicación debe **normalizar** los números al guardarlos: aceptar «9 1234 5678», «+56 9…», «0912…», y completar con el código del país configurado.
- Funciona igual con WhatsApp Business. Si el paciente no tiene WhatsApp, abre un aviso del propio WhatsApp: no hay forma de saberlo de antemano.

## Cómo se cuentan las sesiones

1. Se leen todos los eventos del calendario elegido desde la fecha de inicio que él indique.
2. Para cada paciente se buscan los eventos cuyo título contenga alguno de sus nombres registrados (sin distinguir mayúsculas ni tildes).
3. Se descartan los eventos cancelados, borrados o marcados como no válidos (según lo que responda en el informe).
4. Los eventos repetidos se expanden: una serie semanal cuenta una sesión por cada semana transcurrida.
5. Se muestra el resultado como **propuesta**. El profesional puede sumar o restar y su corrección queda guardada.
6. Los eventos que no coinciden con ningún paciente se listan aparte («¿es un paciente nuevo?») para no perder ninguno.

Riesgos conocidos: nombres iguales o parecidos entre pacientes, eventos con apodos, y sesiones que se reprogramaron creando un evento nuevo (se cuentan dos veces).

## Dónde se guardan los datos

- Todo en un archivo dentro de la carpeta de datos de la aplicación, en su computador. Sin servidor, sin cuenta, sin sincronización en la nube.
- Se guarda: lista de pacientes, teléfonos, ajustes, correcciones del conteo, pagos.
- **No se guarda** nada clínico.
- La URL secreta del calendario (o el permiso de Google) se guarda en el almacén seguro del sistema operativo, no en texto plano.
- Se agregará una opción de **exportar copia de seguridad**, porque si se pierde el computador se pierde la lista.
- Son datos de salud, así que antes de usar esto con pacientes reales conviene confirmar con él qué normas de su país o de su colegio profesional aplican.

## Fases

| Fase | Qué se entrega | Qué necesita |
|---|---|---|
| **0. Información** | Esta carpeta, respuestas y el informe del calendario | Respuestas del profesional |
| **1. Maqueta** | La burbuja y el panel con datos inventados, para que vea cómo se siente | Casi nada |
| **2. Calendario** | Lee sus eventos reales y muestra las sesiones de mañana y de la semana | La dirección iCal o el inicio de sesión |
| **3. Mensajes** | Pacientes con teléfono, botón **Enviar mensaje**, aviso al empezar el día | Lista de pacientes y texto del mensaje |
| **4. Conteo** | Lista de pacientes con sesiones propuestas y corregibles | El informe del calendario |
| **5. Deudas** | Registro de pagos y pantalla de deudas | Definir cómo cobra |
| **6. Instalador** | Un archivo que instala todo y se abre solo al encender | Saber si usa Windows o Mac |

La fase 1 se puede hacer ya mismo y sirve para decidir muchas de las preguntas del documento 02 viendo la burbuja en pantalla.
