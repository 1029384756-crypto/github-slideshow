'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Historial, instantanea, aplicarCopia } = require('../src/lib/historial');
const { datosIniciales } = require('../src/lib/almacen');

const carpeta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'historial-'));
const dia = (n) => new Date(2026, 0, n, 9, 30, 15);
const conPacientes = (...nombres) => {
  const d = datosIniciales();
  d.pacientes = nombres.map((n, i) => ({ id: `p${i}`, nombre: n, telefono: '56912345678', alias: [] }));
  d.ajustes.calendarioCifrado = 'raw:https://secreto.example/calendario.ics';
  d.mejoras = [{ id: 'm1', creadoEn: '2026-01-01T00:00:00Z', texto: 'nota', enviadoEn: null }];
  return d;
};

test('la copia diaria se guarda una sola vez por día', () => {
  const h = new Historial(carpeta());
  const datos = conPacientes('Ana');
  assert.equal(h.guardarDiaria(datos, dia(5), '0.1.0'), '2026-01-05');
  assert.equal(h.guardarDiaria(datos, dia(5), '0.1.0'), null, 'la segunda vez del mismo día no hace nada');
  assert.equal(h.guardarDiaria(datos, dia(6), '0.1.0'), '2026-01-06');
  assert.deepEqual(h.listar().map((c) => c.id), ['2026-01-06', '2026-01-05']);
});

test('la copia lleva pacientes y ajustes de uso, pero nunca el calendario secreto ni las notas', () => {
  const dir = carpeta();
  const h = new Historial(dir);
  h.guardarDiaria(conPacientes('Ana', 'Luis'), dia(5), '0.1.0');
  const crudo = fs.readFileSync(path.join(dir, 'historial', '2026-01-05.json'), 'utf8');
  assert.ok(!crudo.includes('secreto.example'), 'la dirección secreta no debe estar en la copia');
  assert.ok(!crudo.includes('calendarioCifrado'));
  assert.ok(!crudo.includes('"nota"'), 'las notas de mejoras no van en la copia');
  const copia = h.leer('2026-01-05');
  assert.equal(copia.datos.pacientes.length, 2);
  assert.equal(copia.version, '0.1.0');
  assert.equal(h.listar()[0].pacientes, 2);
});

test('volver atrás recupera pacientes y ajustes, y conserva el calendario, las notas y la posición', () => {
  const h = new Historial(carpeta());
  const datos = conPacientes('Ana', 'Luis');
  datos.ajustes.mensaje = 'Hola {nombre}';
  datos.enviados = { s1: '2026-01-05T10:00:00Z' };
  h.guardarDiaria(datos, dia(5));

  // Después "algo sale mal": se pierden pacientes, se cambia el mensaje y se agrega una nota nueva.
  datos.pacientes = [];
  datos.enviados = {};
  datos.ajustes.mensaje = 'otro';
  datos.ajustes.posicion = { x: 10, y: 20 };
  datos.mejoras.push({ id: 'm2', creadoEn: '2026-01-06T00:00:00Z', texto: 'nueva', enviadoEn: null });

  aplicarCopia(datos, h.leer('2026-01-05'));
  assert.deepEqual(datos.pacientes.map((p) => p.nombre), ['Ana', 'Luis']);
  assert.equal(datos.ajustes.mensaje, 'Hola {nombre}');
  assert.deepEqual(Object.keys(datos.enviados), ['s1']);
  assert.equal(datos.ajustes.calendarioCifrado, 'raw:https://secreto.example/calendario.ics');
  assert.deepEqual(datos.ajustes.posicion, { x: 10, y: 20 });
  assert.equal(datos.mejoras.length, 2, 'las notas no se pierden al volver atrás');
});

test('aplicarCopia rechaza una copia dañada sin tocar nada', () => {
  const datos = conPacientes('Ana');
  assert.throws(() => aplicarCopia(datos, { datos: {} }), /formato/);
  assert.throws(() => aplicarCopia(datos, null), /formato/);
  assert.equal(datos.pacientes.length, 1);
});

test('copias manuales y de seguridad: nombre propio, y no pisan la diaria', () => {
  const h = new Historial(carpeta());
  const datos = conPacientes('Ana');
  h.guardarDiaria(datos, dia(5));
  const manual = h.guardarExtra('manual', datos, dia(5));
  const seguridad = h.guardarExtra('antes-de-volver', datos, new Date(2026, 0, 5, 18, 0, 0));
  assert.match(manual, /^2026-01-05-093015-manual$/);
  assert.match(seguridad, /^2026-01-05-180000-antes-de-volver$/);
  assert.equal(h.listar().length, 3);
  assert.throws(() => h.guardarExtra('cualquiera', datos), /motivo/i);
});

test('solo acepta ids con forma de fecha: no se puede salir de la carpeta', () => {
  const h = new Historial(carpeta());
  for (const malo of ['../datos', '..\\datos', '2026-01-05/../../x', 'datos', '', null, undefined, '2026-01-05.json']) {
    assert.throws(() => h.leer(malo), /no existe/, `debería rechazar ${JSON.stringify(malo)}`);
  }
});

test('conserva 60 días de copias diarias y 20 de las otras; borra las más viejas', () => {
  const dir = carpeta();
  const h = new Historial(dir);
  const datos = conPacientes('Ana');
  for (let i = 0; i < 70; i += 1) h.guardarDiaria(datos, new Date(2026, 0, 1 + i, 8, 0, 0));
  const diarias = h.listar().filter((c) => c.motivo === 'diaria');
  assert.equal(diarias.length, 60);
  assert.equal(diarias.at(-1).id, '2026-01-11', 'se borraron las 10 más antiguas');
  for (let i = 0; i < 25; i += 1) h.guardarExtra('manual', datos, new Date(2026, 5, 1, 10, 0, i));
  assert.equal(h.listar().filter((c) => c.motivo === 'manual').length, 20);
});

test('una copia dañada no tumba la lista', () => {
  const dir = carpeta();
  const h = new Historial(dir);
  h.guardarDiaria(conPacientes('Ana'), dia(5));
  fs.writeFileSync(path.join(dir, 'historial', '2026-01-06.json'), '{ esto no es json');
  fs.writeFileSync(path.join(dir, 'historial', 'basura.txt'), 'hola');
  assert.deepEqual(h.listar().map((c) => c.id), ['2026-01-05']);
});

test('instantanea es una copia independiente de los datos vivos', () => {
  const datos = conPacientes('Ana');
  const foto = instantanea(datos);
  datos.pacientes[0].nombre = 'Cambiado';
  assert.equal(foto.pacientes[0].nombre, 'Ana');
});
