'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { rectangulosDeCirculo, distanciaAlCirculo } = require('../src/lib/forma');

const cubre = (rects, x, y) => rects.some((r) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height);

test('el círculo cubre el centro y deja libres las cuatro esquinas', () => {
  const rects = rectangulosDeCirculo(56);
  assert.ok(cubre(rects, 28, 28));
  for (const [x, y] of [[0, 0], [55, 0], [0, 55], [55, 55], [2, 2], [53, 53]]) {
    assert.equal(cubre(rects, x, y), false, `la esquina (${x}, ${y}) debe quedar fuera`);
  }
});

test('el círculo toca los cuatro lados de la ventana', () => {
  const rects = rectangulosDeCirculo(56);
  assert.ok(cubre(rects, 28, 0) && cubre(rects, 28, 55) && cubre(rects, 0, 28) && cubre(rects, 55, 28));
});

test('es simétrico y contiene todo el círculo visible de 48 px (con su aumento al arrastrar)', () => {
  const rects = rectangulosDeCirculo(56);
  for (let y = 0; y < 56; y += 1) {
    for (let x = 0; x < 56; x += 1) {
      assert.equal(cubre(rects, x, y), cubre(rects, 55 - x, y), `simetría horizontal en (${x}, ${y})`);
      assert.equal(cubre(rects, x, y), cubre(rects, x, 55 - y), `simetría vertical en (${x}, ${y})`);
    }
  }
  // El aro visible mide 48 px y al arrastrar se agranda un 10 %: radio 26,4 desde el centro (28, 28).
  for (let grados = 0; grados < 360; grados += 5) {
    const a = (grados * Math.PI) / 180;
    const x = Math.floor(28 + Math.cos(a) * 26.3);
    const y = Math.floor(28 + Math.sin(a) * 26.3);
    assert.ok(cubre(rects, x, y), `el borde visible en ${grados}° (${x}, ${y}) debe quedar dentro de la forma`);
  }
});

test('el área es la de un círculo (±3 %)', () => {
  const area = rectangulosDeCirculo(56).reduce((suma, r) => suma + r.width * r.height, 0);
  const esperado = Math.PI * 28 * 28;
  assert.ok(Math.abs(area - esperado) / esperado < 0.03, `área ${area}, esperada ${esperado.toFixed(0)}`);
});

test('rechaza diámetros que no sirven', () => {
  for (const malo of [0, 1, -4, 3.5, NaN, '56']) assert.throws(() => rectangulosDeCirculo(malo));
});

test('distanciaAlCirculo: 0 dentro y encima, y crece hacia afuera', () => {
  const c = { x: 100, y: 100 };
  assert.equal(distanciaAlCirculo({ x: 100, y: 100 }, c, 24), 0);
  assert.equal(distanciaAlCirculo({ x: 124, y: 100 }, c, 24), 0);
  assert.equal(distanciaAlCirculo({ x: 134, y: 100 }, c, 24), 10);
  // En diagonal, la esquina del cuadrado que rodea al círculo ya está "afuera".
  assert.ok(distanciaAlCirculo({ x: 124, y: 124 }, c, 24) > 9);
});

const { comportamientoDeLaBurbuja } = require('../src/lib/forma');

const reglas = { radioTransparencia: 140, esperaSolidaMs: 400, esperaAtravesarMs: 3000 };
const comportamiento = (extra) => comportamientoDeLaBurbuja({ distancia: 0, esperaEncimaMs: 0, ocupada: false, ...reglas, ...extra });

test('burbuja: lejos del mouse se ve normal; cerca se aclara', () => {
  assert.deepEqual(comportamiento({ distancia: 500 }), { transparente: false, atravesar: false });
  assert.deepEqual(comportamiento({ distancia: 100 }), { transparente: true, atravesar: false });
  assert.deepEqual(comportamiento({ distancia: 1 }), { transparente: true, atravesar: false });
});

test('burbuja: con el mouse encima, primero se aclara, luego es sólida para poder hacerle clic', () => {
  assert.deepEqual(comportamiento({ esperaEncimaMs: 0 }), { transparente: true, atravesar: false });
  assert.deepEqual(comportamiento({ esperaEncimaMs: 399 }), { transparente: true, atravesar: false });
  assert.deepEqual(comportamiento({ esperaEncimaMs: 400 }), { transparente: false, atravesar: false });
  assert.deepEqual(comportamiento({ esperaEncimaMs: 2999 }), { transparente: false, atravesar: false });
});

test('burbuja: a los 3 segundos encima sin hacer clic, deja pasar los clics (y se aclara para avisarlo)', () => {
  assert.deepEqual(comportamiento({ esperaEncimaMs: 3000 }), { transparente: true, atravesar: true });
  assert.deepEqual(comportamiento({ esperaEncimaMs: 60000 }), { transparente: true, atravesar: true });
});

test('burbuja: con un clic o arrastre en curso, o con el panel abierto, nunca deja pasar los clics', () => {
  assert.deepEqual(comportamiento({ esperaEncimaMs: 60000, ocupada: true }), { transparente: false, atravesar: false });
  assert.deepEqual(comportamiento({ distancia: 50, ocupada: true }), { transparente: false, atravesar: false });
});

test('burbuja: al sacar el mouse del círculo vuelve a responder', () => {
  assert.equal(comportamiento({ esperaEncimaMs: 5000 }).atravesar, true);
  assert.equal(comportamiento({ distancia: 2, esperaEncimaMs: 5000 }).atravesar, false);
});
