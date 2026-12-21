'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Registro, limpiarLinea } = require('../src/lib/registro');

const carpeta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'registro-'));

test('anota una línea por hecho, con fecha y hora', () => {
  const r = new Registro(carpeta());
  r.escribir('info', 'La aplicación se abrió', new Date(2026, 0, 5, 8, 1, 2));
  r.escribir('error', 'Algo falló', new Date(2026, 0, 5, 8, 1, 3));
  assert.equal(r.leer(), '2026-01-05 08:01:02 [info] La aplicación se abrió\n2026-01-05 08:01:03 [error] Algo falló\n');
});

test('un mensaje con saltos de línea o demasiado largo queda en una sola línea corta', () => {
  assert.equal(limpiarLinea('uno\n  dos\r\n tres'), 'uno dos tres');
  const larga = limpiarLinea('x'.repeat(2000));
  assert.equal(larga.length, 501);
  assert.ok(larga.endsWith('…'));
});

test('cuando se pasa del tamaño, conserva solo las últimas 1000 líneas', () => {
  const r = new Registro(carpeta(), { maximoBytes: 20 * 1024 });
  for (let i = 0; i < 1500; i += 1) r.escribir('info', `línea número ${i}`, new Date(2026, 0, 5));
  const lineas = r.leer().split('\n').filter(Boolean);
  assert.ok(lineas.length <= 1000, `quedaron ${lineas.length}`);
  assert.ok(lineas.at(-1).endsWith('línea número 1499'), 'la última línea es la más reciente');
});

test('nunca lanza error, aunque no se pueda escribir', () => {
  const dir = carpeta();
  const r = new Registro(dir);
  fs.rmSync(dir, { recursive: true, force: true });
  assert.doesNotThrow(() => r.escribir('error', 'no hay carpeta'));
  assert.equal(r.leer(), '');
});
