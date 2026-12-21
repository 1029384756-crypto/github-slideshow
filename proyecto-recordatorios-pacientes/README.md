# Burbuja de recordatorios de sesiones

Aplicación de escritorio para un profesional que atiende pacientes con cita en Google Calendar y se comunica con ellos por WhatsApp Business.

**Estado:** prototipo 1 funcionando (solo recordatorios de WhatsApp) y con el armado del instalador de Windows listo para correr; el instalador todavía no se ha probado en un Windows real. El conteo de sesiones y las deudas quedan para después.

## La idea en cinco líneas

1. Una burbuja flotante y arrastrable vive sobre el escritorio, siempre visible por encima de las demás aplicaciones.
2. Al empezar el día avisa: «Mañana es la sesión de Pepito» y trae un botón **Enviar mensaje**.
3. El botón abre WhatsApp con el chat del paciente y el texto ya escrito. Él solo aprieta enviar. La aplicación no envía nada por su cuenta.
4. Al apretar la burbuja se ve el panel con los recordatorios de mañana y las sesiones de la semana. *(Más adelante: quién debe dinero y el número de sesiones de cada paciente.)*
5. Lee el Google Calendar del profesional, nunca lo modifica. Todo queda guardado en su computador.

## Qué hay en esta carpeta

| Archivo | Para qué sirve |
|---|---|
| [01-que-vamos-a-construir.md](01-que-vamos-a-construir.md) | Qué hará la aplicación, tal como la entendimos, y qué decisiones están pendientes. |
| [02-preguntas-para-el-profesional.md](02-preguntas-para-el-profesional.md) | Lo que necesitamos que él nos conteste antes de construir. Está marcado qué es imprescindible. |
| [03-informe-google-calendar.md](03-informe-google-calendar.md) | Cómo describir (o exportar) la forma en que tiene ordenado su calendario. |
| [04-plan-tecnico.md](04-plan-tecnico.md) | Cómo la construiríamos, las opciones de conexión con Google y las fases. |
| [app/](app/README.md) | **El prototipo**: la aplicación de escritorio. Cómo probarla, qué hace y qué falta probar. |
| [vista-previa/](vista-previa/README.md) | La misma burbuja en el navegador, con datos de ejemplo, para verla sin instalar nada. |

## Orden recomendado

1. Que el profesional pruebe la vista previa y diga qué cambiaría.
2. Armar el instalador de Windows (pestaña Actions de GitHub → «Instalador de Windows»; pasos en `app/README.md`) e instalarlo en su computador.
3. Probarlo con su calendario real y con pacientes de distintos países.
4. Enviarle `02` y `03` (solo lo imprescindible, marcado con ⭐, ya que el prototipo cubre lo básico).
5. Más adelante: conteo de sesiones y deudas.
