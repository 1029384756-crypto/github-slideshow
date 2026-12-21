'use strict';

const { etiquetaDia, sumarDias } = require('./fechas');
const { construirDias, contarPendientes } = require('./recordatorios');
const { PACIENTES_DEMO, sesionesDemo } = require('./demo');

// Todo lo que las ventanas necesitan para dibujarse, calculado a partir de los
// datos guardados y del calendario. Lo usan la aplicación y la vista previa.
//
// `demo`: todavía no hay calendario conectado, se usan datos de ejemplo.
function construirEstado({ ahora, demo, datos, enviadosDemo, calendario, empaquetada = false, diasAdelante = 7 }) {
  const pacientes = demo ? PACIENTES_DEMO : datos.pacientes;
  const sesiones = demo ? sesionesDemo(ahora) : calendario.sesiones;
  const dias = construirDias(sesiones, {
    pacientes,
    ignorados: new Set(demo ? [] : datos.ignorados),
    enviados: demo ? enviadosDemo : datos.enviados,
    plantilla: datos.ajustes.mensaje,
    ahora,
    diasAdelante,
  });
  return {
    demo,
    empaquetada,
    hoyEtiqueta: etiquetaDia(ahora, ahora),
    mananaEtiqueta: etiquetaDia(sumarDias(ahora, 1), ahora),
    dias,
    pendientes: contarPendientes(dias),
    pacientes: pacientes.map((p) => ({ id: p.id, nombre: p.nombre, telefono: p.telefono, alias: p.alias ?? [] })),
    error: demo ? null : calendario.error,
    actualizadoEn: demo ? null : calendario.actualizadoEn,
    ajustes: {
      mensaje: datos.ajustes.mensaje,
      horaAviso: datos.ajustes.horaAviso,
      codigoPais: datos.ajustes.codigoPais,
      abrirAlIniciar: datos.ajustes.abrirAlIniciar,
      calendarioConectado: !demo,
    },
  };
}

module.exports = { construirEstado };
