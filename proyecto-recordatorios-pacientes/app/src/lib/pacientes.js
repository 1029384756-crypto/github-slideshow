'use strict';

const { normalizarTelefono } = require('./telefono');

// Revisa lo que se escribió en el formulario de un paciente.
// Si está bien devuelve { ok: true, nombre, telefono (solo dígitos), alias: [] };
// si no, { ok: false, campo, error } con el campo que hay que corregir.
function validarPaciente(datos, codigoPais) {
  const nombre = String(datos?.nombre ?? '').trim();
  if (!nombre) return { ok: false, campo: 'nombre', error: 'Escribe el nombre del paciente.' };

  const telefono = normalizarTelefono(datos?.telefono, codigoPais);
  if (!telefono.ok) return { ok: false, campo: 'telefono', error: telefono.error };

  const alias = String(datos?.alias ?? '')
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);
  return { ok: true, nombre, telefono: telefono.digitos, alias };
}

module.exports = { validarPaciente };
