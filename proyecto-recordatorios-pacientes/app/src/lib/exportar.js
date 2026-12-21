'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { claveDia } = require('./fechas');
const { notasEnTexto } = require('./mejoras');

// La exportación para Bruno: un solo archivo .zip con todo lo que necesita para entender y
// arreglar la aplicación de Adriano.
//
//   Sin datos: la aplicación (su código), los ajustes, las notas de mejoras y el registro.
//   Con datos: además los pacientes, las marcas de enviado y el historial de copias diarias.
//
// Nunca se incluye la dirección secreta del calendario.

const MAXIMO_BYTES_CODIGO = 20 * 1024 * 1024;

function nombreDelArchivo(ahora, conDatos) {
  return `Burbuja-para-Bruno-${claveDia(ahora)}-${conDatos ? 'con-datos' : 'sin-datos'}.zip`;
}

/** Lee el código de la aplicación (la carpeta `src` y `package.json`). Funciona también dentro de app.asar. */
function leerCodigoFuente(raiz) {
  const entradas = [];
  let total = 0;
  const recorrer = (relativa) => {
    for (const item of fs.readdirSync(path.join(raiz, relativa), { withFileTypes: true })) {
      const rutaRelativa = path.posix.join(relativa.split(path.sep).join('/'), item.name);
      if (item.isDirectory()) recorrer(rutaRelativa);
      else if (item.isFile()) {
        const datos = fs.readFileSync(path.join(raiz, rutaRelativa));
        total += datos.length;
        if (total > MAXIMO_BYTES_CODIGO) throw new Error('El código de la aplicación es más grande de lo esperado.');
        entradas.push({ nombre: `aplicacion/${rutaRelativa}`, datos });
      }
    }
  };
  recorrer('src');
  entradas.push({ nombre: 'aplicacion/package.json', datos: fs.readFileSync(path.join(raiz, 'package.json')) });
  return entradas;
}

function leeme({ conDatos, version, plataforma, ahora, cantidad }) {
  return [
    'EXPORTACIÓN DE LA BURBUJA DE RECORDATORIOS',
    '',
    `Fecha: ${ahora.toISOString()}`,
    `Versión de la aplicación: ${version || 'desconocida'}`,
    `Sistema: ${plataforma}`,
    `Incluye datos de pacientes e historial: ${conDatos ? 'SÍ' : 'NO'}`,
    '',
    'Qué hay en este archivo:',
    '  aplicacion/        El código de la aplicación tal como la tiene instalada (para trabajar sobre su estructura).',
    '                     Para abrirla: instalar Node.js, entrar a la carpeta «aplicacion», «npm install» y «npm start».',
    '  ajustes.json       Mensaje de recordatorio, hora del aviso, país y demás ajustes. Sin la dirección del calendario.',
    '  mejoras.txt        Las notas que escribió en la aplicación (también en mejoras.json), con la fecha y si ya se enviaron.',
    '  registro.txt       Cuaderno de la aplicación: aperturas, copias del día y errores. No lleva nombres de pacientes.',
    ...(conDatos
      ? [
        '  datos/pacientes.json     Los pacientes (nombre, teléfono y alias), las sesiones ya enviadas y los eventos ignorados.',
        `  datos/historial/         Las ${cantidad} copias diarias guardadas (una por día), con el mismo formato.`,
      ]
      : ['', 'No se incluyeron pacientes ni historial: son datos de salud y no hace falta tenerlos para ver la estructura.']),
    '',
    'Atención: si este archivo trae datos de pacientes, bórralo cuando termines de usarlo y no lo subas a ningún repositorio.',
    '',
  ].join('\n');
}

/**
 * Devuelve la lista de archivos de la exportación, lista para `crearZip`.
 * `fuente` ya viene leída (ver `leerCodigoFuente`); `copias` son {id, texto} del historial.
 */
function armarExportacion({
  conDatos, ahora = new Date(), version = '', plataforma = '', datos, calendarioConectado = false,
  registroTexto = '', fuente = [], copias = [],
}) {
  const json = (valor) => `${JSON.stringify(valor, null, 2)}\n`;
  const a = datos.ajustes ?? {};
  const archivos = [
    { nombre: 'LEEME.txt', datos: leeme({ conDatos, version, plataforma, ahora, cantidad: copias.length }) },
    ...fuente,
    {
      nombre: 'ajustes.json',
      datos: json({
        version, plataforma, calendarioConectado: Boolean(calendarioConectado),
        mensaje: a.mensaje, horaAviso: a.horaAviso, avisoDiario: a.avisoDiario, pais: a.pais, abrirAlIniciar: a.abrirAlIniciar,
      }),
    },
    { nombre: 'mejoras.json', datos: json(datos.mejoras ?? []) },
    { nombre: 'mejoras.txt', datos: notasEnTexto(datos.mejoras ?? []) },
    { nombre: 'registro.txt', datos: registroTexto || 'Sin registro todavía.\n' },
  ];
  if (conDatos) {
    archivos.push({
      nombre: 'datos/pacientes.json',
      datos: json({ pacientes: datos.pacientes ?? [], enviados: datos.enviados ?? {}, ignorados: datos.ignorados ?? [] }),
    });
    for (const copia of copias) archivos.push({ nombre: `datos/historial/${copia.id}.json`, datos: copia.texto });
  }
  return archivos;
}

module.exports = { armarExportacion, leerCodigoFuente, nombreDelArchivo };
