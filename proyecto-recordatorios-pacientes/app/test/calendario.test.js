'use strict';
process.env.TZ = 'Europe/Madrid';

const test = require('node:test');
const assert = require('node:assert/strict');
const { leerSesiones } = require('../src/lib/calendario');

// Calendario de ejemplo con la misma forma que exporta Google Calendar.
const ICS = `BEGIN:VCALENDAR
PRODID:-//Google Inc//Google Calendar 70.9054//EN
VERSION:2.0
CALSCALE:GREGORIAN
BEGIN:VTIMEZONE
TZID:Europe/Madrid
X-LIC-LOCATION:Europe/Madrid
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
DTSTART;TZID=Europe/Madrid:20261116T100000
DTEND;TZID=Europe/Madrid:20261116T110000
RRULE:FREQ=WEEKLY;BYDAY=MO
EXDATE;TZID=Europe/Madrid:20261228T100000
UID:semanal@google.com
SUMMARY:Pepito Pérez
STATUS:CONFIRMED
END:VEVENT
BEGIN:VEVENT
DTSTART;TZID=Europe/Madrid:20270104T120000
DTEND;TZID=Europe/Madrid:20270104T130000
RECURRENCE-ID;TZID=Europe/Madrid:20270104T100000
UID:semanal@google.com
SUMMARY:Pepito Pérez (movida)
STATUS:CONFIRMED
END:VEVENT
BEGIN:VEVENT
DTSTART:20261222T140000Z
DTEND:20261222T150000Z
UID:suelto@google.com
SUMMARY:Camila González
STATUS:CONFIRMED
END:VEVENT
BEGIN:VEVENT
DTSTART:20261223T100000Z
DTEND:20261223T110000Z
UID:cancelada@google.com
SUMMARY:Sofía Díaz
STATUS:CANCELLED
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:20261224
DTEND;VALUE=DATE:20261225
UID:todoeldia@google.com
SUMMARY:Nochebuena
END:VEVENT
BEGIN:VEVENT
DTSTART;TZID=Europe/Madrid:20261230T090000
DTEND;TZID=Europe/Madrid:20261230T100000
UID:fuera@google.com
SUMMARY:Fuera de rango
END:VEVENT
END:VCALENDAR
`;

const desde = new Date('2026-12-20T00:00:00+01:00');
const hasta = new Date('2027-01-03T23:59:59+01:00');

function leer(hastaFecha = hasta) {
  return leerSesiones(ICS, { desde, hasta: hastaFecha });
}

test('expande el evento semanal y respeta el día excluido', () => {
  const pepito = leer().filter((s) => s.title === 'Pepito Pérez');
  // 21 dic sí (10:00 en Madrid = 09:00Z), 28 dic excluido, 4 ene fuera de rango.
  assert.deepEqual(pepito.map((s) => s.start.toISOString()), ['2026-12-21T09:00:00.000Z']);
});

test('una sesión movida aparece en su nueva hora', () => {
  const r = leerSesiones(ICS, { desde, hasta: new Date('2027-01-10T23:59:59+01:00') });
  const movida = r.find((s) => s.title === 'Pepito Pérez (movida)');
  assert.ok(movida);
  assert.equal(movida.start.toISOString(), '2027-01-04T11:00:00.000Z');
  assert.equal(r.some((s) => s.start.toISOString() === '2027-01-04T09:00:00.000Z'), false);
});

test('las horas en UTC se pasan bien a la hora local', () => {
  const camila = leer().find((s) => s.title === 'Camila González');
  assert.equal(camila.start.getHours(), 15); // 14:00Z = 15:00 en Madrid
});

test('descarta las canceladas', () => {
  assert.equal(leer().some((s) => s.title === 'Sofía Díaz'), false);
});

test('marca los eventos de todo el día', () => {
  const noche = leer().find((s) => s.title === 'Nochebuena');
  assert.equal(noche.allDay, true);
});

test('no devuelve lo que cae fuera del rango pedido', () => {
  const r = leer(new Date('2026-12-26T23:59:59+01:00'));
  assert.equal(r.some((s) => s.title === 'Fuera de rango'), false);
  assert.equal(r.some((s) => s.title === 'Camila González'), true);
});

test('las sesiones salen ordenadas por fecha y con identificador único', () => {
  const r = leer();
  const inicios = r.map((s) => s.start.getTime());
  assert.deepEqual(inicios, [...inicios].sort((a, b) => a - b));
  assert.equal(new Set(r.map((s) => s.id)).size, r.length);
});

test('un archivo que no es un calendario lanza error', () => {
  assert.throws(() => leerSesiones('esto no es un calendario', { desde, hasta }));
});
