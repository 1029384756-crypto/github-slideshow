'use strict';

const ICAL = require('ical.js');

const MAX_REPETICIONES = 5000;

// Lee un calendario en formato iCal (el que entrega Google Calendar con su
// "dirección secreta") y devuelve las sesiones que caen entre `desde` y `hasta`.
// Expande los eventos que se repiten, respeta las fechas excluidas y las
// ocurrencias movidas, y descarta las canceladas.
//
// Cada sesión: { id, title, start: Date, end: Date, allDay }
function leerSesiones(textoIcs, { desde, hasta }) {
  const raiz = new ICAL.Component(ICAL.parse(textoIcs));

  ICAL.TimezoneService.reset();
  for (const zona of raiz.getAllSubcomponents('vtimezone')) {
    ICAL.TimezoneService.register(new ICAL.Timezone(zona));
  }

  const maestros = new Map();
  const excepciones = [];
  for (const vevento of raiz.getAllSubcomponents('vevent')) {
    const evento = new ICAL.Event(vevento);
    if (evento.isRecurrenceException()) excepciones.push(evento);
    else maestros.set(evento.uid, evento);
  }
  for (const excepcion of excepciones) {
    const maestro = maestros.get(excepcion.uid);
    if (maestro) maestro.relateException(excepcion);
    // Una excepción sin evento base se trata como un evento suelto.
    else maestros.set(`${excepcion.uid}#${excepcion.recurrenceId}`, excepcion);
  }

  const sesiones = [];
  const agregar = (uid, item, inicio, fin) => {
    if (item.component.getFirstPropertyValue('status') === 'CANCELLED') return;
    const start = inicio.toJSDate();
    if (start < desde || start > hasta) return;
    sesiones.push({
      id: `${uid}|${start.toISOString()}`,
      title: item.summary || '(sin título)',
      start,
      end: fin.toJSDate(),
      allDay: inicio.isDate,
    });
  };

  for (const [uid, evento] of maestros) {
    if (!evento.isRecurring()) {
      agregar(uid, evento, evento.startDate, evento.endDate);
      continue;
    }
    const iterador = evento.iterator();
    const limite = new Date(hasta.getTime() + 2 * 86400000);
    let siguiente;
    let vueltas = 0;
    while ((siguiente = iterador.next()) && vueltas++ < MAX_REPETICIONES) {
      if (siguiente.toJSDate() > limite) break;
      const detalle = evento.getOccurrenceDetails(siguiente);
      agregar(uid, detalle.item, detalle.startDate, detalle.endDate);
    }
  }

  return sesiones.sort((a, b) => a.start - b.start);
}

module.exports = { leerSesiones };
