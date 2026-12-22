'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { burbujaDebeMostrarse, ESPERA_ERROR_MS } = require('../src/lib/inicio');

const base = {
  alIniciarSesion: true, calendarioConectado: true, pendientes: 0, hayError: false, msDesdeInicio: 0,
};

test('abierta por una persona, la burbuja siempre se ve', () => {
  assert.equal(burbujaDebeMostrarse({ ...base, alIniciarSesion: false }), true);
});

test('al encender el computador y sin nada por enviar, queda oculta', () => {
  assert.equal(burbujaDebeMostrarse(base), false);
  assert.equal(burbujaDebeMostrarse({ ...base, msDesdeInicio: 60 * 60 * 1000 }), false);
});

test('al encender el computador, aparece apenas hay algo por enviar', () => {
  assert.equal(burbujaDebeMostrarse({ ...base, pendientes: 1 }), true);
  assert.equal(burbujaDebeMostrarse({ ...base, pendientes: 5, hayError: true }), true);
});

test('sin calendario conectado (primera vez) se ve, para poder configurarlo', () => {
  assert.equal(burbujaDebeMostrarse({ ...base, calendarioConectado: false }), true);
});

test('si el calendario no se puede leer, se espera un rato (sin internet al arrancar) y después se muestra', () => {
  assert.equal(burbujaDebeMostrarse({ ...base, hayError: true, msDesdeInicio: 30 * 1000 }), false);
  assert.equal(burbujaDebeMostrarse({ ...base, hayError: true, msDesdeInicio: ESPERA_ERROR_MS - 1 }), false);
  assert.equal(burbujaDebeMostrarse({ ...base, hayError: true, msDesdeInicio: ESPERA_ERROR_MS }), true);
  assert.equal(burbujaDebeMostrarse({ ...base, hayError: false, msDesdeInicio: ESPERA_ERROR_MS * 3 }), false, 'sin error y sin nada por enviar, sigue oculta');
});
