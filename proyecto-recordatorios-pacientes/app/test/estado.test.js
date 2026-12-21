'use strict';
process.env.TZ = 'Europe/Madrid';

const test = require('node:test');
const assert = require('node:assert/strict');
const { construirEstado } = require('../src/lib/estado');
const { validarPaciente } = require('../src/lib/pacientes');
const { datosIniciales } = require('../src/lib/almacen');

const AHORA = new Date(2026, 11, 20, 20, 0); // domingo 20 dic, 20:00

test('sin calendario conectado se usan datos de ejemplo y hay pendientes', () => {
  const estado = construirEstado({
    ahora: AHORA, demo: true, datos: datosIniciales(), enviadosDemo: {}, calendario: null,
  });
  assert.equal(estado.demo, true);
  assert.equal(estado.pendientes, 3);
  assert.equal(estado.mananaEtiqueta, 'Mañana · lunes 21 de diciembre');
  assert.equal(estado.ajustes.calendarioConectado, false);
  assert.equal(estado.pacientes.length, 4);
});

test('con calendario conectado usa las sesiones y los pacientes guardados', () => {
  const datos = datosIniciales();
  datos.pacientes.push({ id: 'p1', nombre: 'Lucía Fuentes', telefono: '56987654321', alias: [] });
  const calendario = {
    sesiones: [{ id: 's1', title: 'Lucía Fuentes', start: new Date(2026, 11, 21, 10), allDay: false }],
    error: 'Sin conexión',
    actualizadoEn: '2026-12-20T19:00:00.000Z',
  };
  const estado = construirEstado({ ahora: AHORA, demo: false, datos, enviadosDemo: {}, calendario });
  assert.equal(estado.demo, false);
  assert.equal(estado.pendientes, 1);
  assert.equal(estado.error, 'Sin conexión');
  assert.equal(estado.dias[0].items[0].mensaje, 'Hola Lucía, te recuerdo la sesión de mañana.');
  assert.equal(estado.ajustes.calendarioConectado, true);
});

test('el estado nunca incluye la dirección secreta del calendario', () => {
  const datos = datosIniciales();
  datos.ajustes.calendarioCifrado = 'raw:https://calendar.google.com/secreto-123.ics';
  const calendario = { sesiones: [], error: null, actualizadoEn: null };
  const estado = construirEstado({ ahora: AHORA, demo: false, datos, enviadosDemo: {}, calendario });
  assert.equal(JSON.stringify(estado).includes('secreto-123'), false);
});

test('validarPaciente acepta datos correctos y limpia el teléfono y los alias', () => {
  const r = validarPaciente({ nombre: '  Pepito Pérez ', telefono: '9 1234 5678', alias: 'Pepito, Pepe P ,, ' }, '56');
  assert.deepEqual(r, { ok: true, nombre: 'Pepito Pérez', telefono: '56912345678', alias: ['Pepito', 'Pepe P'] });
});

test('validarPaciente indica qué campo corregir', () => {
  assert.deepEqual(
    validarPaciente({ nombre: ' ', telefono: '+56912345678' }, '').campo, 'nombre',
  );
  const sinTelefono = validarPaciente({ nombre: 'Ana', telefono: '123' }, '56');
  assert.equal(sinTelefono.ok, false);
  assert.equal(sinTelefono.campo, 'telefono');
  assert.match(sinTelefono.error, /no parece válido/);
});
