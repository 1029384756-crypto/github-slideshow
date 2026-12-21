'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { PAISES, buscarPais, paisDeNumero } = require('../src/lib/paises');

test('los países que Adriano mencionó están en la lista', () => {
  for (const [codigo, prefijo] of [['CL', '56'], ['UY', '598'], ['AR', '54'], ['US', '1']]) {
    assert.equal(buscarPais(codigo)?.prefijo, prefijo);
  }
});

test('no hay códigos repetidos ni prefijos repetidos', () => {
  assert.equal(new Set(PAISES.map((p) => p.codigo)).size, PAISES.length);
  assert.equal(new Set(PAISES.map((p) => p.prefijo)).size, PAISES.length);
});

test('el país de un número se reconoce por su prefijo, también de 3 dígitos', () => {
  assert.equal(paisDeNumero('56912345678')?.codigo, 'CL');
  assert.equal(paisDeNumero('59899123456')?.codigo, 'UY');
  assert.equal(paisDeNumero('5491123456789')?.codigo, 'AR');
  assert.equal(paisDeNumero('12025550123')?.codigo, 'US');
  assert.equal(paisDeNumero('+34 612 345 678')?.codigo, 'ES');
  assert.equal(paisDeNumero('999123456789'), null);
  assert.equal(paisDeNumero(''), null);
});
