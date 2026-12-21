'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Almacen } = require('../src/lib/almacen');
const { cifrar, descifrar } = require('../src/lib/secreto');

const carpetaTemporal = () => fs.mkdtempSync(path.join(os.tmpdir(), 'burbuja-test-'));

test('un almacén nuevo trae los valores por defecto', () => {
  const a = new Almacen(carpetaTemporal());
  assert.equal(a.datos.ajustes.horaAviso, '08:00');
  assert.equal(a.datos.ajustes.mensaje, 'Hola {nombre}, te recuerdo la sesión {cuando}.');
  assert.deepEqual(a.datos.pacientes, []);
  assert.equal(a.datos.ajustes.pais, 'CL');
  assert.equal(a.datos.ajustes.avisoDiario, false, 'el panel del día viene apagado');
  assert.equal(a.datos.ajustes.abrirAlIniciar, true);
});

test('un archivo de una versión anterior con código de país numérico se actualiza', () => {
  const carpeta = carpetaTemporal();
  fs.writeFileSync(path.join(carpeta, 'datos.json'), JSON.stringify({ ajustes: { codigoPais: '598' }, pacientes: [] }));
  const a = new Almacen(carpeta);
  assert.equal(a.datos.ajustes.pais, 'UY');
  assert.equal('codigoPais' in a.datos.ajustes, false);
  fs.writeFileSync(path.join(carpeta, 'datos.json'), JSON.stringify({ ajustes: { codigoPais: '' } }));
  assert.equal(new Almacen(carpeta).datos.ajustes.pais, 'CL');
});

test('lo guardado se recupera al abrir de nuevo', () => {
  const carpeta = carpetaTemporal();
  const a = new Almacen(carpeta);
  a.datos.pacientes.push({ id: 'x', nombre: 'Pepito', telefono: '5691', alias: [] });
  a.datos.ajustes.pais = 'UY';
  a.guardar();
  const b = new Almacen(carpeta);
  assert.equal(b.datos.pacientes[0].nombre, 'Pepito');
  assert.equal(b.datos.ajustes.pais, 'UY');
  assert.equal(b.datos.ajustes.horaAviso, '08:00'); // lo no guardado sigue con su valor por defecto
});

test('un archivo dañado se aparta y no se pierde', () => {
  const carpeta = carpetaTemporal();
  fs.writeFileSync(path.join(carpeta, 'datos.json'), '{esto no es json');
  const a = new Almacen(carpeta);
  assert.deepEqual(a.datos.pacientes, []);
  const apartados = fs.readdirSync(carpeta).filter((f) => f.includes('danado'));
  assert.equal(apartados.length, 1);
  assert.equal(fs.readFileSync(path.join(carpeta, apartados[0]), 'utf8'), '{esto no es json');
});

test('limpiarEnviados borra solo lo de hace más de 30 días', () => {
  const a = new Almacen(carpetaTemporal());
  const ahora = new Date('2026-12-20T12:00:00Z');
  a.datos.enviados = {
    viejo: '2026-10-01T10:00:00Z',
    reciente: '2026-12-19T10:00:00Z',
  };
  a.limpiarEnviados(ahora);
  assert.deepEqual(Object.keys(a.datos.enviados), ['reciente']);
});

const almacenFalso = {
  isEncryptionAvailable: () => true,
  encryptString: (t) => Buffer.from(`CIFRADO(${t})`),
  decryptString: (b) => b.toString().replace(/^CIFRADO\(|\)$/g, ''),
};

test('el secreto se cifra con el almacén del sistema y se recupera', () => {
  const guardado = cifrar('https://calendar.google.com/secreto.ics', almacenFalso);
  assert.ok(guardado.startsWith('enc:'));
  assert.equal(guardado.includes('secreto'), false);
  assert.equal(descifrar(guardado, almacenFalso), 'https://calendar.google.com/secreto.ics');
});

test('sin almacén seguro se guarda en claro pero se recupera igual', () => {
  const sin = { isEncryptionAvailable: () => false };
  const guardado = cifrar('https://x/y.ics', sin);
  assert.ok(guardado.startsWith('raw:'));
  assert.equal(descifrar(guardado, sin), 'https://x/y.ics');
});

test('un secreto vacío o ilegible da texto vacío', () => {
  assert.equal(cifrar('', almacenFalso), '');
  assert.equal(descifrar('', almacenFalso), '');
  assert.equal(descifrar('basura', almacenFalso), '');
  assert.equal(descifrar('enc:!!!', { decryptString() { throw new Error('mal'); } }), '');
});
