'use strict';
process.env.TZ = 'Europe/Madrid';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizarTexto, buscarPaciente, armarMensaje, construirDias, contarPendientes,
  PLANTILLA_POR_DEFECTO,
} = require('../src/lib/recordatorios');
const { cuando, etiquetaDia } = require('../src/lib/fechas');

// Domingo 20 de diciembre de 2026, 20:00 hora de Madrid.
const AHORA = new Date(2026, 11, 20, 20, 0);
const fecha = (d, h = 10, m = 0) => new Date(2026, 11, d, h, m);

const PACIENTES = [
  { id: 'p1', nombre: 'Pepito Pérez', telefono: '56911111111', alias: ['Pepe P'] },
  { id: 'p2', nombre: 'Ana', telefono: '56922222222', alias: [] },
  { id: 'p3', nombre: 'Ana María Soto', telefono: '56933333333', alias: [] },
];

test('normalizarTexto quita tildes, mayúsculas y signos', () => {
  assert.equal(normalizarTexto('  Sesión: Pepito (ONLINE) '), 'sesion pepito online');
  assert.equal(normalizarTexto('Ñandú'), 'nandu');
});

test('buscarPaciente encuentra el nombre dentro del título', () => {
  assert.equal(buscarPaciente('Sesión Pepito Pérez', PACIENTES).id, 'p1');
  assert.equal(buscarPaciente('PEPITO PEREZ - online', PACIENTES).id, 'p1');
});

test('buscarPaciente usa los alias', () => {
  assert.equal(buscarPaciente('Pepe P', PACIENTES).id, 'p1');
});

test('buscarPaciente exige palabra completa', () => {
  assert.equal(buscarPaciente('Anabel', PACIENTES), null);
  assert.equal(buscarPaciente('Ana', PACIENTES).id, 'p2');
});

test('buscarPaciente prefiere el nombre más largo', () => {
  assert.equal(buscarPaciente('Ana María Soto', PACIENTES).id, 'p3');
});

test('buscarPaciente devuelve null si no hay coincidencia', () => {
  assert.equal(buscarPaciente('Almuerzo con Juan', PACIENTES), null);
});

test('cuando: hoy, mañana, esta semana y más adelante', () => {
  assert.equal(cuando(fecha(20, 9), AHORA), 'de hoy');
  assert.equal(cuando(fecha(21), AHORA), 'de mañana');
  assert.equal(cuando(fecha(23), AHORA), 'del miércoles');
  assert.equal(cuando(fecha(26), AHORA), 'del sábado');
  // A 7 días o más se agrega la fecha, porque "del domingo" sería ambiguo.
  assert.equal(cuando(fecha(27), AHORA), 'del domingo 27 de diciembre');
  assert.equal(cuando(fecha(28), AHORA), 'del lunes 28 de diciembre');
});

test('etiquetaDia', () => {
  assert.equal(etiquetaDia(fecha(21), AHORA), 'Mañana · lunes 21 de diciembre');
  assert.equal(etiquetaDia(fecha(23), AHORA), 'Miércoles 23 de diciembre');
});

test('mensaje por defecto es el que pidió el profesional', () => {
  const m = armarMensaje(PLANTILLA_POR_DEFECTO, { nombre: 'Pepito Pérez', fecha: fecha(21), ahora: AHORA });
  assert.equal(m, 'Hola Pepito, te recuerdo la sesión de mañana.');
});

test('mensaje con hora, nombre completo y día lejano', () => {
  const m = armarMensaje('{nombre_completo}: {hora} {cuando}', {
    nombre: 'Pepito Pérez', fecha: fecha(23, 9, 5), ahora: AHORA,
  });
  assert.equal(m, 'Pepito Pérez: 09:05 del miércoles');
});

test('un marcador desconocido se deja como está', () => {
  const m = armarMensaje('Hola {nombre} {cosa}', { nombre: 'Ana', fecha: fecha(21), ahora: AHORA });
  assert.equal(m, 'Hola Ana {cosa}');
});

const SESIONES = [
  { id: 's-hoy', title: 'Ana', start: fecha(20, 18), allDay: false },
  { id: 's1', title: 'Pepito Pérez', start: fecha(21, 10), allDay: false },
  { id: 's2', title: 'Reunión del colegio', start: fecha(21, 14), allDay: false },
  { id: 's3', title: 'Ana', start: fecha(21, 9), allDay: false },
  { id: 's4', title: 'Pepito Pérez', start: fecha(23, 10), allDay: false },
  { id: 's-todo', title: 'Feriado', start: fecha(22, 0), allDay: true },
  { id: 's-lejos', title: 'Ana', start: fecha(29, 10), allDay: false },
];

function dias(extra = {}) {
  return construirDias(SESIONES, {
    pacientes: PACIENTES, ignorados: new Set(), enviados: {},
    plantilla: PLANTILLA_POR_DEFECTO, ahora: AHORA, ...extra,
  });
}

test('construirDias agrupa por día, desde mañana y ordenado por hora', () => {
  const r = dias();
  assert.deepEqual(r.map((d) => d.clave), ['2026-12-21', '2026-12-23']);
  assert.deepEqual(r[0].items.map((i) => i.hora), ['09:00', '10:00', '14:00']);
  assert.equal(r[0].esManana, true);
  assert.equal(r[1].esManana, false);
});

test('construirDias deja fuera hoy, lo de todo el día y lo que está a más de 7 días', () => {
  const ids = dias().flatMap((d) => d.items.map((i) => i.id));
  assert.deepEqual(ids.sort(), ['s1', 's2', 's3', 's4']);
});

test('cada sesión sabe si es de un paciente y trae su mensaje', () => {
  const [manana] = dias();
  const pepito = manana.items.find((i) => i.id === 's1');
  assert.equal(pepito.estado, 'listo');
  assert.equal(pepito.mensaje, 'Hola Pepito, te recuerdo la sesión de mañana.');
  const colegio = manana.items.find((i) => i.id === 's2');
  assert.equal(colegio.estado, 'sin_paciente');
  assert.equal(colegio.mensaje, null);
});

test('los eventos ignorados no aparecen', () => {
  const r = dias({ ignorados: new Set(['reunion del colegio']) });
  assert.equal(r[0].items.some((i) => i.id === 's2'), false);
});

test('contarPendientes solo cuenta lo de mañana, de pacientes y sin enviar', () => {
  assert.equal(contarPendientes(dias()), 2);
  assert.equal(contarPendientes(dias({ enviados: { s1: '2026-12-20T19:00:00.000Z' } })), 1);
  assert.equal(contarPendientes([]), 0);
});

test('lo enviado queda marcado', () => {
  const [manana] = dias({ enviados: { s1: '2026-12-20T19:00:00.000Z' } });
  assert.equal(manana.items.find((i) => i.id === 's1').enviadoEn, '2026-12-20T19:00:00.000Z');
  assert.equal(manana.items.find((i) => i.id === 's3').enviadoEn, null);
});
