# Qué vamos a construir

Esto es lo que entendimos de la conversación. Lo que figura como **por confirmar** hay que cerrarlo con el profesional.

## 1. La burbuja

- Ventana pequeña, sin marco, siempre por encima de las otras aplicaciones. No aparece como un programa normal.
- Icono (decidido después): un círculo blanco con aro negro y un punto negro al centro, las mismas proporciones del logo de Formato Bruno. Se probó con un cuadrado alrededor del punto y se descartó. Sin números, insignias ni globos de notificación: tiene que pasar casi desapercibido. Colores y letras de Formato Bruno (terracota, Josefin Sans y Lora).
- Se puede arrastrar y recuerda dónde la dejó.
- **Se vuelve transparente cuando el mouse pasa cerca**, para no tapar lo que hay debajo.
- **Por confirmar:** si se aclara al acercarse el mouse, ¿cómo la aprieta? Propuesta: se aclara mientras el mouse cruza cerca, y si el mouse se queda quieto encima durante unos instantes vuelve a verse sólida y se puede apretar.

## 2. El panel (al apretar la burbuja)

Se despliega junto a la burbuja, también flotante, con cuatro secciones:

| Sección | Qué muestra |
|---|---|
| **Recordar mañana** | Pacientes con sesión mañana, cada uno con su botón **Enviar mensaje**. |
| **Esta semana** | Las sesiones que vienen en los próximos días. |
| **Deudas** | Quién le debe dinero y cuánto. |
| **Pacientes** | Lista de pacientes actuales con su conteo de sesiones. |

## 3. El aviso al empezar el día

Una ventanita pequeña, por ejemplo:

> **Mañana es la sesión de Pepito** · [Enviar mensaje]

Se muestra una vez al día cuando el computador está encendido. Si el computador estaba apagado a esa hora, aparece la primera vez que se abre la aplicación.

**Por confirmar:** a qué hora, qué pasa con las sesiones del lunes (¿se recuerdan el viernes o el domingo?) y si prefiere una tarjeta por paciente o una sola con todos.

## 4. El mensaje de WhatsApp

La aplicación solo arma un enlace con este formato:

```
https://wa.me/<número con código de país, sin +, espacios ni guiones>?text=<mensaje codificado>
```

Al apretarlo se abre WhatsApp (la aplicación de escritorio o WhatsApp Web) en el chat de ese paciente con el texto ya escrito. Él revisa y aprieta enviar.

Mensaje por defecto: `Hola {nombre}, te recuerdo la sesión de mañana.`

**Ventajas de hacerlo así:**
- Funciona con su número de WhatsApp Business actual, sin conectar nada con Meta.
- No cuesta nada por mensaje y no hay plantillas que aprobar.
- No hay riesgo de que bloqueen el número por automatizar envíos.
- Él ve y puede cambiar cada mensaje antes de mandarlo.

**Por confirmar:** si el mensaje debe incluir la hora, el lugar o un enlace de videollamada, y si quiere textos distintos para sesiones presenciales y online.

## 5. La lista de pacientes y el conteo de sesiones

Por cada paciente la aplicación guarda:

- Nombre
- Cómo aparece escrito en el calendario (puede ser más de una forma)
- Número de WhatsApp
- Precio por sesión (si quiere llevar deudas)
- Estado: actual o inactivo

El conteo sale así: la aplicación busca en el calendario los eventos que contengan el nombre del paciente y **propone** un número de sesiones. El profesional lo revisa y lo corrige si hace falta. Las correcciones se respetan en adelante.

**Por confirmar:** qué cuenta como sesión realizada (¿solo las pasadas?, ¿se descuentan las canceladas?) y desde qué fecha se cuenta.

## 6. Las deudas

Google Calendar no sabe quién pagó. Hay que decidir de dónde sale ese dato:

- **A.** Marcar cada sesión como pagada o pendiente dentro de la aplicación.
- **B.** Llevar un saldo por paciente (cobrado menos pagado).
- **C.** Leerlo de una planilla que él ya use.

Es la parte menos definida. Depende de cómo cobra hoy.

## 7. Lo que NO hará en la primera versión

- No envía mensajes por sí sola.
- No lee las respuestas de los pacientes.
- No modifica el Google Calendar, solo lo lee.
- No guarda notas clínicas ni nada de lo que pasa dentro de las sesiones.
- No usa ningún servidor: los datos quedan en el computador del profesional.
