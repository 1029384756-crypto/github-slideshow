'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { crearZip, leerZip, crc32 } = require('../src/lib/zip');
const { armarExportacion, leerCodigoFuente, nombreDelArchivo } = require('../src/lib/exportar');
const { datosIniciales } = require('../src/lib/almacen');

test('crc32 da los valores conocidos', () => {
  assert.equal(crc32(Buffer.from('')), 0);
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
});

test('el zip se puede volver a leer: nombres con tildes, texto y binarios intactos', () => {
  const binario = Buffer.from([0, 1, 2, 3, 250, 251, 252, 253, 254, 255]);
  const zip = crearZip([
    { nombre: 'LEEME.txt', datos: 'Hola, ¿cómo estás? ñandú' },
    { nombre: 'carpeta/niño.json', datos: JSON.stringify({ a: 1 }) },
    { nombre: 'carpeta\\windows.bin', datos: binario },
    { nombre: 'vacio.txt', datos: '' },
  ]);
  const archivos = leerZip(zip);
  assert.deepEqual(archivos.map((a) => a.nombre), ['LEEME.txt', 'carpeta/niño.json', 'carpeta/windows.bin', 'vacio.txt']);
  assert.equal(archivos[0].datos.toString('utf8'), 'Hola, ¿cómo estás? ñandú');
  assert.deepEqual(archivos[2].datos, binario);
  assert.equal(archivos[3].datos.length, 0);
});

test('un zip dañado se detecta', () => {
  const zip = crearZip([{ nombre: 'a.txt', datos: 'contenido '.repeat(50) }]);
  zip[40] ^= 0xff; // rompe el contenido comprimido
  assert.throws(() => leerZip(zip));
  assert.throws(() => leerZip(Buffer.from('no soy un zip')), /No es un ZIP/);
});

test('el nombre del archivo dice la fecha y si lleva datos', () => {
  assert.equal(nombreDelArchivo(new Date(2026, 0, 5), false), 'Burbuja-para-Bruno-2026-01-05-sin-datos.zip');
  assert.equal(nombreDelArchivo(new Date(2026, 0, 5), true), 'Burbuja-para-Bruno-2026-01-05-con-datos.zip');
});

function datosDePrueba() {
  const d = datosIniciales();
  d.pacientes = [{ id: 'p1', nombre: 'Paciente Secreto', telefono: '56912345678', alias: ['Pacs'] }];
  d.enviados = { s1: '2026-01-05T10:00:00Z' };
  d.ignorados = ['reunión'];
  d.ajustes.calendarioCifrado = 'raw:https://calendar.google.com/calendar/ical/MUY-SECRETO/basic.ics';
  d.ajustes.posicion = { x: 5, y: 5 };
  d.mejoras = [{ id: 'm1', creadoEn: '2026-01-05T10:00:00Z', texto: 'Quiero un botón más grande', enviadoEn: null }];
  return d;
}
const fuente = [{ nombre: 'aplicacion/src/main.js', datos: '// código' }, { nombre: 'aplicacion/package.json', datos: '{}' }];
const copias = [{ id: '2026-01-04', texto: '{"copia":4}' }, { id: '2026-01-05', texto: '{"copia":5}' }];
const base = { ahora: new Date(2026, 0, 6), version: '0.1.0', plataforma: 'win32', registroTexto: 'línea de registro\n', fuente, copias };

test('sin datos: lleva la aplicación, ajustes, notas y registro; nada de pacientes ni historial', () => {
  const archivos = armarExportacion({ ...base, conDatos: false, datos: datosDePrueba(), calendarioConectado: true });
  const nombres = archivos.map((a) => a.nombre);
  assert.deepEqual(nombres, [
    'LEEME.txt', 'aplicacion/src/main.js', 'aplicacion/package.json', 'ajustes.json', 'mejoras.json', 'mejoras.txt', 'registro.txt',
  ]);
  const todo = archivos.map((a) => String(a.datos)).join('\n');
  assert.ok(!todo.includes('Paciente Secreto') && !todo.includes('56912345678'), 'no debe haber datos de pacientes');
  assert.ok(!todo.includes('MUY-SECRETO') && !todo.includes('calendarioCifrado'), 'no debe haber nada del calendario');
  assert.match(todo, /Incluye datos de pacientes e historial: NO/);
  const ajustes = JSON.parse(archivos.find((a) => a.nombre === 'ajustes.json').datos);
  assert.equal(ajustes.calendarioConectado, true);
  assert.equal(ajustes.version, '0.1.0');
  assert.ok(!('posicion' in ajustes));
  assert.match(archivos.find((a) => a.nombre === 'mejoras.txt').datos, /Quiero un botón más grande/);
});

test('con datos: además lleva pacientes y todo el historial, pero nunca el calendario secreto', () => {
  const archivos = armarExportacion({ ...base, conDatos: true, datos: datosDePrueba(), calendarioConectado: true });
  const nombres = archivos.map((a) => a.nombre);
  assert.ok(nombres.includes('datos/pacientes.json'));
  assert.ok(nombres.includes('datos/historial/2026-01-04.json') && nombres.includes('datos/historial/2026-01-05.json'));
  const pacientes = JSON.parse(archivos.find((a) => a.nombre === 'datos/pacientes.json').datos);
  assert.equal(pacientes.pacientes[0].nombre, 'Paciente Secreto');
  assert.deepEqual(pacientes.ignorados, ['reunión']);
  const todo = archivos.map((a) => String(a.datos)).join('\n');
  assert.ok(!todo.includes('MUY-SECRETO'), 'la dirección secreta del calendario nunca sale');
  assert.match(todo, /Incluye datos de pacientes e historial: SÍ/);
  assert.match(todo, /Las 2 copias diarias/);
});

test('todo el paquete cabe en un zip que se lee de vuelta', () => {
  const archivos = armarExportacion({ ...base, conDatos: true, datos: datosDePrueba() });
  const leidos = leerZip(crearZip(archivos));
  assert.equal(leidos.length, archivos.length);
  assert.equal(leidos.find((a) => a.nombre === 'registro.txt').datos.toString('utf8'), 'línea de registro\n');
});

test('leerCodigoFuente toma src y package.json, y nada más', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'codigo-'));
  fs.mkdirSync(path.join(raiz, 'src', 'lib'), { recursive: true });
  fs.mkdirSync(path.join(raiz, 'node_modules', 'x'), { recursive: true });
  fs.writeFileSync(path.join(raiz, 'src', 'main.js'), 'main');
  fs.writeFileSync(path.join(raiz, 'src', 'lib', 'a.js'), 'a');
  fs.writeFileSync(path.join(raiz, 'package.json'), '{"name":"x"}');
  fs.writeFileSync(path.join(raiz, 'node_modules', 'x', 'i.js'), 'no');
  fs.writeFileSync(path.join(raiz, 'datos.json'), 'secreto');
  const nombres = leerCodigoFuente(raiz).map((e) => e.nombre).sort();
  assert.deepEqual(nombres, ['aplicacion/package.json', 'aplicacion/src/lib/a.js', 'aplicacion/src/main.js']);
});
