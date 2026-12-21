'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizarTelefono, construirEnlaceWhatsApp } = require('../src/lib/telefono');

test('número internacional con + y espacios', () => {
  const r = normalizarTelefono('+56 9 1234 5678');
  assert.deepEqual(r, { ok: true, digitos: '56912345678', formato: '+56912345678' });
});

test('número con 00 delante', () => {
  assert.equal(normalizarTelefono('0034 612 345 678').digitos, '34612345678');
});

test('número local usa el código de país configurado', () => {
  assert.equal(normalizarTelefono('9 1234 5678', '56').digitos, '56912345678');
  assert.equal(normalizarTelefono('9 1234 5678', '+56').digitos, '56912345678');
});

test('quita el cero inicial de los números locales', () => {
  assert.equal(normalizarTelefono('0612345678', '34').digitos, '34612345678');
});

test('guiones y paréntesis se ignoran', () => {
  assert.equal(normalizarTelefono('+56 (9) 1234-5678').digitos, '56912345678');
});

test('número local sin código de país configurado pide el código', () => {
  const r = normalizarTelefono('9 1234 5678');
  assert.equal(r.ok, false);
  assert.match(r.error, /código de país/);
});

test('vacío o demasiado corto o largo es inválido', () => {
  assert.equal(normalizarTelefono('').ok, false);
  assert.equal(normalizarTelefono('   ').ok, false);
  assert.equal(normalizarTelefono('+56 123').ok, false);
  assert.equal(normalizarTelefono('+1234567890123456').ok, false);
});

test('enlace de WhatsApp codifica tildes, comas y espacios', () => {
  const url = construirEnlaceWhatsApp('56912345678', 'Hola Pepito, te recuerdo la sesión de mañana.');
  assert.equal(
    url,
    'https://wa.me/56912345678?text=Hola%20Pepito%2C%20te%20recuerdo%20la%20sesi%C3%B3n%20de%20ma%C3%B1ana.',
  );
  assert.equal(
    decodeURIComponent(new URL(url).searchParams.get('text')),
    'Hola Pepito, te recuerdo la sesión de mañana.',
  );
});

test('enlace sin teléfono abre WhatsApp para elegir contacto', () => {
  assert.equal(construirEnlaceWhatsApp('', 'Hola'), 'https://wa.me/?text=Hola');
});

test('el teléfono del enlace solo lleva dígitos aunque venga sucio', () => {
  assert.match(construirEnlaceWhatsApp('+56 9/../x', 'a'), /^https:\/\/wa\.me\/569\?text=a$/);
});
