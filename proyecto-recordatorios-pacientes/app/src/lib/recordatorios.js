'use strict';

const { claveDia, cuando, etiquetaDia, hora, inicioDelDia, sumarDias, diferenciaEnDias } = require('./fechas');

const PLANTILLA_POR_DEFECTO = 'Hola {nombre}, te recuerdo la sesión {cuando}.';

// Minúsculas, sin tildes y sin signos: "Sesión: Pepito (online)" -> "sesion pepito online"
function normalizarTexto(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function primerNombre(nombre) {
  return String(nombre ?? '').trim().split(/\s+/)[0] ?? '';
}

// Busca de qué paciente es un evento del calendario. El nombre del paciente (o
// cualquiera de sus alias) tiene que aparecer en el título como palabra completa.
// Si coinciden varios, gana el nombre más largo.
function buscarPaciente(titulo, pacientes) {
  const texto = ` ${normalizarTexto(titulo)} `;
  let elegido = null;
  let largo = 0;
  for (const paciente of pacientes) {
    for (const nombre of [paciente.nombre, ...(paciente.alias ?? [])]) {
      const n = normalizarTexto(nombre);
      if (n && texto.includes(` ${n} `) && n.length > largo) {
        elegido = paciente;
        largo = n.length;
      }
    }
  }
  return elegido;
}

// Rellena {nombre}, {nombre_completo}, {cuando} y {hora}. Lo que no reconoce se deja tal cual.
function armarMensaje(plantilla, { nombre, fecha, ahora }) {
  const valores = {
    nombre: primerNombre(nombre),
    nombre_completo: String(nombre ?? '').trim(),
    cuando: cuando(fecha, ahora),
    hora: hora(fecha),
  };
  return String(plantilla || PLANTILLA_POR_DEFECTO).replace(/\{(\w+)\}/g, (completo, clave) =>
    Object.prototype.hasOwnProperty.call(valores, clave) ? valores[clave] : completo,
  );
}

// Ordena las sesiones de los próximos días (desde mañana) en grupos por día.
// Cada sesión sale como:
//   estado "listo"        -> es de un paciente registrado y se le puede escribir
//   estado "sin_paciente" -> el título no coincide con ningún paciente
function construirDias(sesiones, { pacientes, ignorados, enviados, plantilla, ahora, diasAdelante = 7 }) {
  const desde = sumarDias(inicioDelDia(ahora), 1);
  const hasta = sumarDias(desde, diasAdelante);
  const grupos = new Map();

  const ordenadas = [...sesiones].sort((a, b) => a.start - b.start);
  for (const sesion of ordenadas) {
    if (sesion.allDay || sesion.start < desde || sesion.start >= hasta) continue;
    if (ignorados.has(normalizarTexto(sesion.title))) continue;

    const paciente = buscarPaciente(sesion.title, pacientes);
    const clave = claveDia(sesion.start);
    if (!grupos.has(clave)) {
      grupos.set(clave, {
        clave,
        etiqueta: etiquetaDia(sesion.start, ahora),
        esManana: diferenciaEnDias(sesion.start, ahora) === 1,
        items: [],
      });
    }
    grupos.get(clave).items.push({
      id: sesion.id,
      titulo: sesion.title,
      inicio: sesion.start.toISOString(),
      hora: hora(sesion.start),
      estado: paciente ? 'listo' : 'sin_paciente',
      paciente: paciente ? { id: paciente.id, nombre: paciente.nombre } : null,
      mensaje: paciente
        ? armarMensaje(plantilla, { nombre: paciente.nombre, fecha: sesion.start, ahora })
        : null,
      enviadoEn: enviados[sesion.id] ?? null,
    });
  }
  return [...grupos.values()];
}

// Cuántos mensajes de mañana faltan por enviar (es el número de la burbuja).
function contarPendientes(dias) {
  const manana = dias.find((d) => d.esManana);
  if (!manana) return 0;
  return manana.items.filter((i) => i.estado === 'listo' && !i.enviadoEn).length;
}

module.exports = {
  PLANTILLA_POR_DEFECTO, normalizarTexto, primerNombre, buscarPaciente,
  armarMensaje, construirDias, contarPendientes,
};
