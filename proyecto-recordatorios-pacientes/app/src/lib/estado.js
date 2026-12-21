'use strict';

const { etiquetaDia, sumarDias } = require('./fechas');
const { construirDias, contarPendientes } = require('./recordatorios');
const { PACIENTES_DEMO, sesionesDemo } = require('./demo');
const { PAISES, paisDeNumero } = require('./paises');
const { pendientes } = require('./mejoras');

// Todo lo que las ventanas necesitan para dibujarse, calculado a partir de los
// datos guardados y del calendario. Lo usan la aplicación y la vista previa.
//
// `demo`: todavía no hay calendario conectado, se usan datos de ejemplo.
function construirEstado({
  ahora, demo, datos, enviadosDemo, calendario, empaquetada = false, version = '', diasAdelante = 7,
  abiertos = {}, // { [idSesion]: ISO } WhatsApp se abrió con ese mensaje, pero todavía no se confirma que se envió
}) {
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
  for (const dia of dias) {
    for (const item of dia.items) item.abiertoEn = item.estado === 'listo' ? (abiertos[item.id] ?? null) : null;
  }
  return {
    demo,
    empaquetada,
    version,
    hoyEtiqueta: etiquetaDia(ahora, ahora),
    mananaEtiqueta: etiquetaDia(sumarDias(ahora, 1), ahora),
    dias,
    pendientes: contarPendientes(dias),
    paises: PAISES,
    pacientes: pacientes.map((p) => {
      // El país se deduce del número guardado: con él se muestra y se vuelve a separar al editar.
      const pais = paisDeNumero(p.telefono);
      return {
        id: p.id,
        nombre: p.nombre,
        telefono: p.telefono,
        alias: p.alias ?? [],
        pais: pais?.codigo ?? '',
        paisNombre: pais?.nombre ?? '',
        nacional: pais ? p.telefono.slice(pais.prefijo.length) : '',
      };
    }),
    // Las notas para Bruno funcionan igual con calendario conectado o en modo demostración.
    mejoras: {
      notas: [...(datos.mejoras ?? [])]
        .sort((a, b) => (a.creadoEn < b.creadoEn ? 1 : -1))
        .map((n) => ({ id: n.id, creadoEn: n.creadoEn, texto: n.texto, enviadoEn: n.enviadoEn ?? null })),
      pendientes: pendientes(datos.mejoras ?? []).length,
    },
    error: demo ? null : calendario.error,
    actualizadoEn: demo ? null : calendario.actualizadoEn,
    ajustes: {
      mensaje: datos.ajustes.mensaje,
      horaAviso: datos.ajustes.horaAviso,
      avisoDiario: datos.ajustes.avisoDiario,
      pais: datos.ajustes.pais,
      whatsappBruno: datos.ajustes.whatsappBruno ?? '',
      abrirAlIniciar: datos.ajustes.abrirAlIniciar,
      calendarioConectado: !demo,
    },
  };
}

module.exports = { construirEstado };
