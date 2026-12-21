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
  const r = validarPaciente({ nombre: '  Pepito Pérez ', telefono: '9 1234 5678', alias: 'Pepito, Pepe P ,, ' }, 'CL');
  assert.deepEqual(r, { ok: true, nombre: 'Pepito Pérez', telefono: '56912345678', alias: ['Pepito', 'Pepe P'] });
});

test('validarPaciente indica qué campo corregir', () => {
  assert.deepEqual(
    validarPaciente({ nombre: ' ', telefono: '+56912345678' }, '').campo, 'nombre',
  );
  const sinTelefono = validarPaciente({ nombre: 'Ana', telefono: '123' }, 'CL');
  assert.equal(sinTelefono.ok, false);
  assert.equal(sinTelefono.campo, 'telefono');
  assert.match(sinTelefono.error, /no parece válido/);
});

test('cada paciente puede ser de un país distinto del país por defecto', () => {
  const uruguayo = validarPaciente({ nombre: 'Ana', telefono: '099 123 456', pais: 'UY' }, 'CL');
  assert.equal(uruguayo.telefono, '59899123456');
  const estadounidense = validarPaciente({ nombre: 'Bob', telefono: '202 555 0123', pais: 'US' }, 'CL');
  assert.equal(estadounidense.telefono, '12025550123');
  // «Otro país» (pais vacío): el número se escribe completo y no se usa el país por defecto.
  assert.equal(validarPaciente({ nombre: 'Eva', telefono: '612345678', pais: '' }, 'CL').campo, 'telefono');
  assert.equal(validarPaciente({ nombre: 'Eva', telefono: '+34 612 345 678', pais: '' }, 'CL').telefono, '34612345678');
});

test('el estado entrega el país y el número nacional de cada paciente', () => {
  const datos = datosIniciales();
  datos.pacientes.push(
    { id: 'a', nombre: 'Ana', telefono: '59899123456', alias: [] },
    { id: 'b', nombre: 'Bob', telefono: '12025550123', alias: [] },
    { id: 'c', nombre: 'Cai', telefono: '999123456789', alias: [] }, // país que no está en la lista
  );
  const calendario = { sesiones: [], error: null, actualizadoEn: null };
  const { pacientes, paises, ajustes } = construirEstado({ ahora: AHORA, demo: false, datos, enviadosDemo: {}, calendario });
  assert.deepEqual(pacientes.map((p) => [p.pais, p.paisNombre, p.nacional]), [
    ['UY', 'Uruguay', '99123456'],
    ['US', 'Estados Unidos / Canadá', '2025550123'],
    ['', '', ''],
  ]);
  assert.ok(paises.some((p) => p.codigo === 'CL' && p.prefijo === '56'));
  assert.equal(ajustes.pais, 'CL');
  assert.equal(ajustes.avisoDiario, false);
});

test('los pacientes de ejemplo son de distintos países', () => {
  const estado = construirEstado({
    ahora: AHORA, demo: true, datos: datosIniciales(), enviadosDemo: {}, calendario: null,
  });
  assert.deepEqual(estado.pacientes.map((p) => p.pais), ['CL', 'AR', 'UY', 'US']);
});

test('un recordatorio con WhatsApp abierto espera confirmación: sigue pendiente hasta que se confirme', () => {
  const datos = datosIniciales();
  const base = { ahora: AHORA, demo: true, datos, enviadosDemo: {}, calendario: null };
  const manana = (estado) => estado.dias.find((d) => d.esManana).items.filter((i) => i.estado === 'listo');

  const sin = construirEstado(base);
  assert.ok(manana(sin).every((i) => i.abiertoEn === null && i.enviadoEn === null));

  const id = manana(sin)[0].id;
  const abierto = construirEstado({ ...base, abiertos: { [id]: '2026-12-20T19:00:00.000Z' } });
  const item = manana(abierto).find((i) => i.id === id);
  assert.equal(item.abiertoEn, '2026-12-20T19:00:00.000Z');
  assert.equal(item.enviadoEn, null, 'abrir WhatsApp no es enviar');
  assert.equal(abierto.pendientes, sin.pendientes, 'sigue contando como pendiente');
  assert.ok(manana(abierto).filter((i) => i.id !== id).every((i) => i.abiertoEn === null));

  const confirmado = construirEstado({ ...base, enviadosDemo: { [id]: '2026-12-20T19:00:00.000Z' } });
  assert.equal(confirmado.pendientes, sin.pendientes - 1);
});
