'use strict';

const { normalizarTelefono } = require('./telefono');

// Revisa lo que se escribió en el formulario de un paciente.
// `datos.pais` es el país elegido para ese paciente; si no viene, se usa `paisPorDefecto`.
// Si está bien devuelve { ok: true, nombre, telefono (solo dígitos), alias: [] };
// si no, { ok: false, campo, error } con el campo que hay que corregir.
function validarPaciente(datos, paisPorDefecto) {
  const nombre = String(datos?.nombre ?? '').trim();
  if (!nombre) return { ok: false, campo: 'nombre', error: 'Escribe el nombre del paciente.' };

  const telefono = normalizarTelefono(datos?.telefono, datos?.pais ?? paisPorDefecto);
  if (!telefono.ok) return { ok: false, campo: 'telefono', error: telefono.error };

  const alias = String(datos?.alias ?? '')
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);
  return { ok: true, nombre, telefono: telefono.digitos, alias };
}

module.exports = { validarPaciente };
