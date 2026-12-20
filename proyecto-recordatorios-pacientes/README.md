# Burbuja de recordatorios de sesiones

Aplicación de escritorio para un profesional que atiende pacientes con cita en Google Calendar y se comunica con ellos por WhatsApp Business.

**Estado:** fase 0, recopilando información. Todavía no hay nada construido.

## La idea en cinco líneas

1. Una burbuja flotante y arrastrable vive sobre el escritorio, siempre visible por encima de las demás aplicaciones.
2. Al empezar el día avisa: «Mañana es la sesión de Pepito» y trae un botón **Enviar mensaje**.
3. El botón abre WhatsApp con el chat del paciente y el texto ya escrito. Él solo aprieta enviar. La aplicación no envía nada por su cuenta.
4. Al apretar la burbuja se ve el panel con las sesiones de la semana, los recordatorios de mañana, quién debe dinero y la lista de pacientes con su número de sesiones.
5. Lee el Google Calendar del profesional, nunca lo modifica. Todo queda guardado en su computador.

## Qué hay en esta carpeta

| Archivo | Para qué sirve |
|---|---|
| [01-que-vamos-a-construir.md](01-que-vamos-a-construir.md) | Qué hará la aplicación, tal como la entendimos, y qué decisiones están pendientes. |
| [02-preguntas-para-el-profesional.md](02-preguntas-para-el-profesional.md) | Lo que necesitamos que él nos conteste antes de construir. Está marcado qué es imprescindible. |
| [03-informe-google-calendar.md](03-informe-google-calendar.md) | Cómo describir (o exportar) la forma en que tiene ordenado su calendario. |
| [04-plan-tecnico.md](04-plan-tecnico.md) | Cómo la construiríamos, las opciones de conexión con Google y las fases. |

## Orden recomendado

1. Enviarle `02` y `03` al profesional.
2. Con sus respuestas, cerrar las decisiones pendientes de `01`.
3. Construir una maqueta con datos inventados para que vea la burbuja antes de conectar nada real.
