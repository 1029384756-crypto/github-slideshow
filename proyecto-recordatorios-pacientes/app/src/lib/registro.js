'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Un cuaderno de la aplicación: cuándo se abrió, cuándo se hizo la copia del día y qué errores
// ocurrieron. Sirve para que Bruno vea qué pasó cuando algo falla.
//
// Regla de oro: aquí NUNCA se anotan nombres, teléfonos ni textos de pacientes. Solo hechos
// ("copia diaria creada, 12 pacientes") y mensajes de error.

const MAXIMO_BYTES = 200 * 1024;
const LINEAS_QUE_SE_CONSERVAN = 1000;
const LARGO_MAXIMO_LINEA = 500;

const dos = (n) => String(n).padStart(2, '0');

function marcaDeTiempo(d) {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
}

/** Una sola línea, sin saltos y sin pasarse de largo. */
function limpiarLinea(texto) {
  const plano = String(texto ?? '').replace(/\s+/g, ' ').trim();
  return plano.length > LARGO_MAXIMO_LINEA ? `${plano.slice(0, LARGO_MAXIMO_LINEA)}…` : plano;
}

class Registro {
  constructor(carpeta, { maximoBytes = MAXIMO_BYTES } = {}) {
    this.archivo = path.join(carpeta, 'registro.txt');
    this.maximoBytes = maximoBytes;
    fs.mkdirSync(carpeta, { recursive: true });
  }

  /** `tipo`: «info», «copia», «aviso» o «error». Nunca lanza: un cuaderno no debe tumbar la aplicación. */
  escribir(tipo, texto, ahora = new Date()) {
    try {
      fs.appendFileSync(this.archivo, `${marcaDeTiempo(ahora)} [${limpiarLinea(tipo)}] ${limpiarLinea(texto)}\n`);
      if (fs.statSync(this.archivo).size > this.maximoBytes) this.#recortar();
    } catch { /* sin disco o sin permiso: se sigue sin anotar */ }
  }

  #recortar() {
    const lineas = fs.readFileSync(this.archivo, 'utf8').split('\n').filter(Boolean);
    fs.writeFileSync(this.archivo, `${lineas.slice(-LINEAS_QUE_SE_CONSERVAN).join('\n')}\n`);
  }

  leer() {
    try {
      return fs.readFileSync(this.archivo, 'utf8');
    } catch {
      return '';
    }
  }
}

module.exports = { Registro, marcaDeTiempo, limpiarLinea };
