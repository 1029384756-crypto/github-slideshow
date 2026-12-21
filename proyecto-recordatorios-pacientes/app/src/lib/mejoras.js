'use strict';

const crypto = require('node:crypto');

// Las notas de Adriano sobre lo que falla o lo que quiere mejorar. Se van juntando en la
// aplicación; cada una queda marcada con el día en que se le envió a Bruno (o como pendiente).

const LARGO_MAXIMO_NOTA = 600;
const LARGO_MAXIMO_ENLACE = 1800; // las direcciones muy largas fallan en algunos navegadores

// El número de Bruno NO está en el código (el repositorio es público): Adriano lo escribe una vez
// en la aplicación y queda guardado solo en su computador. Llega aquí ya como dígitos (con código
// de país, sin «+»), tal como lo pide wa.me.
const enlaceDeWhatsApp = (numero, texto) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;

const dos = (n) => String(n).padStart(2, '0');
const diaMes = (d) => `${dos(d.getDate())}/${dos(d.getMonth() + 1)}`;
const diaMesAnio = (d) => `${diaMes(d)}/${d.getFullYear()}`;

function validarNota(texto) {
  const limpio = String(texto ?? '').replace(/\r\n/g, '\n').trim();
  if (limpio.length < 3) return { ok: false, error: 'Escribe tu comentario antes de guardarlo.' };
  if (limpio.length > LARGO_MAXIMO_NOTA) {
    return { ok: false, error: `La nota es muy larga (máximo ${LARGO_MAXIMO_NOTA} letras). Divídela en dos.` };
  }
  return { ok: true, texto: limpio };
}

function agregarNota(mejoras, texto, ahora = new Date()) {
  const revisado = validarNota(texto);
  if (!revisado.ok) return revisado;
  const nota = { id: crypto.randomUUID(), creadoEn: ahora.toISOString(), texto: revisado.texto, enviadoEn: null };
  mejoras.push(nota);
  return { ok: true, nota };
}

const pendientes = (mejoras) => mejoras.filter((n) => !n.enviadoEn);

function marcarEnviadas(mejoras, ids, ahora = new Date()) {
  const quiero = new Set(ids);
  let cuantas = 0;
  for (const nota of mejoras) {
    if (quiero.has(nota.id) && !nota.enviadoEn) {
      nota.enviadoEn = ahora.toISOString();
      cuantas += 1;
    }
  }
  return cuantas;
}

/** Solo se pueden borrar las que todavía no se enviaron (las enviadas quedan como registro). */
function borrarPendiente(mejoras, id) {
  const posicion = mejoras.findIndex((n) => n.id === id && !n.enviadoEn);
  if (posicion < 0) return false;
  mejoras.splice(posicion, 1);
  return true;
}

/**
 * Arma el mensaje de WhatsApp con las notas pendientes, de la más antigua a la más nueva,
 * sin pasarse del largo que aguanta un enlace. Devuelve el texto y qué notas entraron.
 */
function mensajeParaBruno({ mejoras, version, numero, ahora = new Date() }) {
  if (!numero) return { texto: '', ids: [], quedan: 0, cortadas: [], enlace: '', faltaNumero: true };
  const lista = pendientes(mejoras).sort((a, b) => (a.creadoEn < b.creadoEn ? -1 : 1));
  if (!lista.length) return { texto: '', ids: [], quedan: 0, cortadas: [], enlace: '' };

  const encabezado = `Hola Bruno, estas son mis notas sobre la aplicación${version ? ` (versión ${version})` : ''}, ${diaMesAnio(ahora)}:`;
  const enlaceDe = (texto) => enlaceDeWhatsApp(numero, texto);
  const entra = (texto) => enlaceDe(texto).length <= LARGO_MAXIMO_ENLACE;

  const lineas = []; // { id, texto }
  const cortadas = [];
  const armar = () => encabezado + lineas.map((l) => l.texto).join('');
  const fecha = (nota) => diaMes(new Date(nota.creadoEn));
  for (const nota of lista) {
    const linea = `\n\n${lineas.length + 1}. (${fecha(nota)}) ${nota.texto}`;
    lineas.push({ id: nota.id, texto: linea });
    if (entra(armar())) continue;
    lineas.pop();
    if (lineas.length === 0) {
      // Una sola nota que no cabe: se manda cortada y se avisa que viene completa en la exportación.
      let corte = nota.texto;
      const cortar = () => `\n\n1. (${fecha(nota)}) ${corte}…`;
      lineas.push({ id: nota.id, texto: cortar() });
      while (corte.length > 20 && !entra(armar())) {
        corte = corte.slice(0, Math.floor(corte.length * 0.85));
        lineas[0].texto = cortar();
      }
      cortadas.push(nota.id);
    }
    break;
  }

  // Si quedaron notas afuera, el mensaje lo dice; para eso hace falta dejar espacio.
  const aviso = (quedan) => `\n\n(Quedan ${quedan} nota${quedan === 1 ? '' : 's'} más; las mando en otro mensaje.)`;
  while (lineas.length > 1 && lista.length > lineas.length && !entra(armar() + aviso(lista.length - lineas.length))) {
    lineas.pop();
  }
  const quedan = lista.length - lineas.length;
  const texto = quedan > 0 ? armar() + aviso(quedan) : armar();
  const ids = lineas.map((l) => l.id);
  return { texto, ids, quedan, cortadas, enlace: enlaceDe(texto) };
}

/** Mensaje corto para acompañar el archivo de exportación (el archivo se adjunta a mano). */
function mensajeDeExportacion({ conDatos, version, numero }) {
  if (!numero) return '';
  const texto = `Hola Bruno, te mando la exportación de la aplicación${version ? ` (versión ${version})` : ''}, ${conDatos ? 'CON datos de pacientes e historial' : 'sin datos de pacientes'}. Va adjunta en este chat.`;
  return enlaceDeWhatsApp(numero, texto);
}

/** Texto plano de todas las notas, para el archivo de exportación. */
function notasEnTexto(mejoras) {
  if (!mejoras.length) return 'Todavía no hay notas.\n';
  return [...mejoras]
    .sort((a, b) => (a.creadoEn < b.creadoEn ? -1 : 1))
    .map((n) => {
      const estado = n.enviadoEn ? `enviada el ${diaMesAnio(new Date(n.enviadoEn))}` : 'pendiente de enviar';
      return `[${diaMesAnio(new Date(n.creadoEn))} · ${estado}]\n${n.texto}\n`;
    })
    .join('\n');
}

module.exports = {
  LARGO_MAXIMO_NOTA, validarNota, agregarNota, pendientes, marcarEnviadas, borrarPendiente,
  mensajeParaBruno, mensajeDeExportacion, notasEnTexto,
};
