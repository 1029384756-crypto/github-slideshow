'use strict';

// Fechas y textos en español, escritos a mano para no depender de la
// configuración de idioma del computador.

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function inicioDelDia(fecha) {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}

function sumarDias(fecha, dias) {
  const d = new Date(fecha);
  d.setDate(d.getDate() + dias);
  return d;
}

// Cuántos días calendario hay entre "ahora" y "fecha" (mañana = 1).
function diferenciaEnDias(fecha, ahora) {
  return Math.round((inicioDelDia(fecha) - inicioDelDia(ahora)) / 86400000);
}

function dos(n) {
  return String(n).padStart(2, '0');
}

function claveDia(fecha) {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

function hora(fecha) {
  return `${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

function fechaLarga(fecha) {
  return `${DIAS[fecha.getDay()]} ${fecha.getDate()} de ${MESES[fecha.getMonth()]}`;
}

function capitalizar(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Frase para completar "te recuerdo la sesión ...":
//   de hoy · de mañana · del lunes · del lunes 28 de diciembre
function cuando(fecha, ahora) {
  const dif = diferenciaEnDias(fecha, ahora);
  if (dif === 0) return 'de hoy';
  if (dif === 1) return 'de mañana';
  if (dif > 1 && dif < 7) return `del ${DIAS[fecha.getDay()]}`;
  return `del ${fechaLarga(fecha)}`;
}

// Título de cada día en la lista: "Mañana · martes 22 de diciembre".
function etiquetaDia(fecha, ahora) {
  const dif = diferenciaEnDias(fecha, ahora);
  if (dif === 0) return `Hoy · ${fechaLarga(fecha)}`;
  if (dif === 1) return `Mañana · ${fechaLarga(fecha)}`;
  return capitalizar(fechaLarga(fecha));
}

module.exports = {
  inicioDelDia, sumarDias, diferenciaEnDias, claveDia, hora,
  fechaLarga, capitalizar, cuando, etiquetaDia,
};
