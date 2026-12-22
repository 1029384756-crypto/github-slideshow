'use strict';

// Cuándo debe verse la burbuja. Si la abrió una persona (acceso directo, menú Inicio), siempre se ve.
// Si se abrió sola al encender el computador, se queda oculta mientras no haya nada que recordar:
// primero lee el calendario y solo aparece cuando hay recordatorios de mañana por enviar.
//
//   alIniciarSesion     la abrió Windows al encender el computador (no una persona)
//   calendarioConectado ya hay un calendario configurado (si no, se ve para poder configurarlo)
//   pendientes          recordatorios de mañana por enviar
//   hayError            no se pudo leer el calendario
//   msDesdeInicio       cuánto lleva abierta
//
// Si el calendario no se puede leer por un buen rato, se ve igual: que no pueda recordar nada
// no debe pasar desapercibido (el error se explica dentro del panel).
const ESPERA_ERROR_MS = 10 * 60 * 1000;

function burbujaDebeMostrarse({
  alIniciarSesion, calendarioConectado, pendientes, hayError, msDesdeInicio, esperaErrorMs = ESPERA_ERROR_MS,
}) {
  if (!alIniciarSesion) return true;
  if (!calendarioConectado) return true;
  if (pendientes > 0) return true;
  return Boolean(hayError) && msDesdeInicio >= esperaErrorMs;
}

module.exports = { burbujaDebeMostrarse, ESPERA_ERROR_MS };
