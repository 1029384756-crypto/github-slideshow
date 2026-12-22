'use strict';

// La burbuja es una ventana cuadrada (las ventanas siempre lo son), pero se ve y se comporta
// como un círculo: lo que queda fuera del círculo no dibuja nada y no recibe el mouse, así que
// el clic "atraviesa" hasta lo que haya debajo.
//
// Electron describe esa forma con una lista de rectángulos. Aquí se arma el círculo como
// una pila de franjas horizontales de 1 px.

/**
 * Rectángulos (relativos a la ventana) que cubren un círculo de `diametro` px
 * que ocupa toda la ventana.
 */
function rectangulosDeCirculo(diametro) {
  if (!Number.isInteger(diametro) || diametro < 2) throw new Error('El diámetro debe ser un entero de al menos 2.');
  const radio = diametro / 2;
  const franjas = [];
  for (let y = 0; y < diametro; y += 1) {
    const dy = y + 0.5 - radio; // centro de la franja
    const mitad = Math.sqrt(radio * radio - dy * dy);
    const x = Math.max(0, Math.round(radio - mitad));
    const ancho = Math.min(diametro, Math.round(radio + mitad)) - x;
    if (ancho > 0) franjas.push({ x, y, width: ancho, height: 1 });
  }
  return franjas;
}

/** Distancia (en px) desde un punto hasta el borde de un círculo; 0 si está encima o dentro. */
function distanciaAlCirculo(punto, centro, radio) {
  return Math.max(0, Math.hypot(punto.x - centro.x, punto.y - centro.y) - radio);
}

// Cómo debe estar la burbuja según dónde está el mouse y hace cuánto.
//   distancia          px entre el mouse y el borde del círculo (0 = encima)
//   esperaEncimaMs     hace cuánto está el mouse encima sin hacer clic
//   ocupada            hay un clic, un arrastre o el panel abierto (la cuenta se reinicia)
// Devuelve { transparente, atravesar }: «transparente» es el aclarado; «atravesar» es dejar pasar los clics.
function comportamientoDeLaBurbuja({
  distancia, esperaEncimaMs, ocupada, radioTransparencia, esperaSolidaMs, esperaAtravesarMs,
}) {
  if (ocupada) return { transparente: false, atravesar: false };
  if (distancia > 0) return { transparente: distancia < radioTransparencia, atravesar: false };
  const atravesar = esperaEncimaMs >= esperaAtravesarMs;
  return { transparente: atravesar || esperaEncimaMs < esperaSolidaMs, atravesar };
}

module.exports = { rectangulosDeCirculo, distanciaAlCirculo, comportamientoDeLaBurbuja };
