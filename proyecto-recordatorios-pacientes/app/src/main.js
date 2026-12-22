'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, Menu, dialog, ipcMain, net, powerMonitor, safeStorage, screen, shell } = require('electron');
const zip = require('./lib/zip');

const { Almacen } = require('./lib/almacen');
const { armarExportacion, leerCodigoFuente, nombreDelArchivo } = require('./lib/exportar');
const { buscarPais } = require('./lib/paises');
const { leerSesiones } = require('./lib/calendario');
const { PACIENTES_DEMO } = require('./lib/demo');
const { construirEstado: calcularEstado } = require('./lib/estado');
const { claveDia, hora, inicioDelDia, sumarDias } = require('./lib/fechas');
const { comportamientoDeLaBurbuja, distanciaAlCirculo, rectangulosDeCirculo } = require('./lib/forma');
const { Historial, aplicarCopia } = require('./lib/historial');
const mejoras = require('./lib/mejoras');
const { validarPaciente } = require('./lib/pacientes');
const { PLANTILLA_POR_DEFECTO, armarMensaje, normalizarTexto } = require('./lib/recordatorios');
const { Registro } = require('./lib/registro');
const { burbujaDebeMostrarse, ESPERA_ERROR_MS } = require('./lib/inicio');
const { cifrar, descifrar } = require('./lib/secreto');
const { construirEnlaceWhatsApp, normalizarTelefono } = require('./lib/telefono');

const TAMANO_BURBUJA = 56; // ventana cuadrada que contiene el círculo de 48 px; la forma la recorta a círculo (ver aplicarFormaCircular)
const PANEL_ANCHO = 380;
const PANEL_ALTO = 560;
const RADIO_TRANSPARENCIA = 140; // a cuántos píxeles de la burbuja empieza a aclararse
const ESPERA_SOLIDA_MS = 400; // cuánto debe quedarse el mouse encima para que vuelva a verse sólida
// Si el mouse se queda encima de la burbuja tanto tiempo sin hacer clic, la burbuja se deja atravesar:
// el clic le llega a lo que hay detrás (un botón, un enlace) y la burbuja no se mueve ni se abre.
const ESPERA_ATRAVESAR_MS = 3000;
const REFRESCO_MS = 10 * 60 * 1000;
// Si no se pudo leer el calendario (por ejemplo, al encender el computador todavía no hay internet),
// se vuelve a intentar pronto: 30 s, 1 min, 2 min, 4 min y luego cada 5 min hasta que funcione.
const REINTENTO_BASE_MS = process.env.BURBUJA_PRUEBA ? 150 : 30 * 1000;
const REINTENTO_MAXIMO_MS = process.env.BURBUJA_PRUEBA ? 600 : 5 * 60 * 1000;
const DIAS_ADELANTE = 7;
// Windows abre la aplicación al encender el computador con este argumento (ver aplicarInicioAutomatico).
const ARGUMENTO_AL_INICIAR = '--al-iniciar';
const ESPERA_ERROR_BURBUJA_MS = (process.env.BURBUJA_PRUEBA && Number(process.env.BURBUJA_ESPERA_ERROR_MS)) || ESPERA_ERROR_MS;

// Para las pruebas automáticas y para desarrollar sin tocar los datos reales.
if (process.env.BURBUJA_DATOS) app.setPath('userData', process.env.BURBUJA_DATOS);

class ErrorUsuario extends Error {}

// Cuaderno de la aplicación (ver lib/registro.js). Todavía no existe al arrancar: se crea en iniciar().
const anotar = (tipo, texto) => registro?.escribir(tipo, texto);

process.on('uncaughtException', (error) => {
  anotar('error', `Error no controlado: ${error?.message ?? error}`);
  console.error(error);
});
process.on('unhandledRejection', (motivo) => {
  anotar('error', `Promesa rechazada: ${motivo?.message ?? motivo}`);
  console.error(motivo);
});

let almacen = null;
let historial = null;
let registro = null;
let ultimaExportacion = null; // ruta del último archivo exportado (solo el programa la conoce)
let burbuja = null;
let panel = null;
let arrastre = null; // posición de la burbuja cuando empezó a arrastrarse
let calendario = { sesiones: [], error: null, actualizadoEn: null };
let cerca = false;
let sobreDesde = null;
let atraviesa = false; // la burbuja está dejando pasar los clics a lo que hay detrás
let presionada = false; // hay un botón del mouse apretado sobre la burbuja (clic o arrastre en curso)
let dialogosAbiertos = 0; // ventanas del sistema (guardar archivo) abiertas encima del panel
let ignorarPerdidaDeFoco = false; // la propia aplicación acaba de abrir WhatsApp o una carpeta
let temporizadorFoco = null;
let ocultadoPorClicAfueraEn = 0; // cuándo se ocultó el panel por un clic afuera (ver burbuja:click)
let reintentos = 0;
let ultimoErrorCalendario = '';
let temporizadorReintento = null;
const enviadosDemo = {};
let alIniciarSesion = false; // la abrió el sistema al encender el computador, no una persona
let burbujaOculta = false; // al encender el computador, se ve solo si hay algo por enviar
const inicioMs = Date.now();
const abiertos = {}; // { [idSesion]: ISO } WhatsApp abierto con el mensaje, esperando que Adriano confirme el envío (solo en memoria)

const preferenciasWeb = () => ({
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
});

// ───────────────────────── Datos ─────────────────────────

const ajustes = () => almacen.datos.ajustes;
const urlCalendario = () => descifrar(ajustes().calendarioCifrado, safeStorage);
const modoDemo = () => !urlCalendario();

function construirEstado() {
  return calcularEstado({
    ahora: new Date(),
    demo: modoDemo(),
    datos: almacen.datos,
    enviadosDemo,
    abiertos,
    calendario,
    empaquetada: app.isPackaged,
    version: app.getVersion(),
    diasAdelante: DIAS_ADELANTE,
  });
}

// La parte blanca de la burbuja se pinta de verde mientras haya recordatorios de mañana por enviar
// (los que ya se abrieron en WhatsApp pero todavía no se confirmaron también cuentan como por enviar).
let burbujaVerde = null;
function pintarBurbuja(hayPendientes, forzar = false) {
  if (!burbuja || burbuja.isDestroyed()) return;
  if (!forzar && hayPendientes === burbujaVerde) return;
  burbujaVerde = hayPendientes;
  burbuja.webContents.send('burbuja:pendientes', hayPendientes);
}

// Al encender el computador la burbuja no aparece sola si no hay nada que recordar: lee el calendario y
// solo se muestra cuando hay recordatorios de mañana por enviar (o si el calendario no se puede leer
// por un buen rato). Abierta a mano, siempre se ve. Mientras está oculta sigue atenta: si después
// aparece algo por enviar, se muestra sola.
function mostrarBurbuja(motivo) {
  if (!burbujaOculta) return;
  burbujaOculta = false;
  if (burbuja && !burbuja.isDestroyed()) burbuja.showInactive();
  anotar('info', `La burbuja apareció: ${motivo}`);
}

function revisarBurbujaOculta(estado) {
  if (!burbujaOculta) return;
  const mostrar = burbujaDebeMostrarse({
    alIniciarSesion,
    calendarioConectado: !estado.demo,
    pendientes: estado.pendientes,
    hayError: Boolean(estado.error),
    msDesdeInicio: Date.now() - inicioMs,
    esperaErrorMs: ESPERA_ERROR_BURBUJA_MS,
  });
  if (mostrar) mostrarBurbuja(estado.pendientes > 0 ? 'hay recordatorios por enviar' : 'no se puede leer el calendario');
}

function actualizarBurbuja(estado = construirEstado()) {
  revisarBurbujaOculta(estado);
  pintarBurbuja(estado.pendientes > 0);
}

function avisarCambio() {
  const estado = construirEstado();
  if (panel && !panel.isDestroyed()) panel.webContents.send('estado:cambio', estado);
  actualizarBurbuja(estado);
  return estado;
}

// ───────────────────────── Calendario ─────────────────────────

async function descargarCalendario(url) {
  const direccion = String(url).trim().replace(/^webcal:/i, 'https:');
  // Solo https (Google siempre lo usa). Las pruebas automáticas pueden usar un servidor local.
  const esLocalDePrueba = process.env.BURBUJA_PRUEBA && /^http:\/\/127\.0\.0\.1[:/]/.test(direccion);
  if (!/^https:\/\//i.test(direccion) && !esLocalDePrueba) {
    throw new ErrorUsuario('La dirección tiene que empezar con https:// o webcal://.');
  }
  let respuesta;
  try {
    respuesta = await net.fetch(direccion, { signal: AbortSignal.timeout(20000) });
  } catch {
    throw new ErrorUsuario('No pude conectar con Google Calendar. Revisa tu conexión a internet.');
  }
  if (!respuesta.ok) {
    throw new ErrorUsuario(
      `Google Calendar respondió con un error (${respuesta.status}). Revisa que la dirección secreta esté completa.`,
    );
  }
  const texto = await respuesta.text();
  if (!texto.includes('BEGIN:VCALENDAR')) {
    throw new ErrorUsuario('Esa dirección no es un calendario iCal. Copia la «Dirección secreta en formato iCal».');
  }
  return texto;
}

async function cargarCalendario(url) {
  const texto = await descargarCalendario(url);
  const ahora = new Date();
  const desde = inicioDelDia(ahora);
  let sesiones;
  try {
    sesiones = leerSesiones(texto, { desde, hasta: sumarDias(desde, DIAS_ADELANTE + 2) });
  } catch {
    throw new ErrorUsuario('No pude entender el contenido de ese calendario.');
  }
  return { sesiones, error: null, actualizadoEn: ahora.toISOString() };
}

function programarReintento() {
  clearTimeout(temporizadorReintento);
  const espera = Math.min(REINTENTO_BASE_MS * 2 ** reintentos, REINTENTO_MAXIMO_MS);
  reintentos += 1;
  temporizadorReintento = setTimeout(() => refrescarCalendario(), espera);
}

async function refrescarCalendario() {
  const url = urlCalendario();
  if (!url) return;
  try {
    calendario = await cargarCalendario(url);
    reintentos = 0;
    clearTimeout(temporizadorReintento);
    if (ultimoErrorCalendario) anotar('info', 'El calendario volvió a leerse bien.');
    ultimoErrorCalendario = '';
  } catch (error) {
    programarReintento();
    // Se anota solo cuando cambia el problema, para no llenar el cuaderno de reintentos iguales.
    const detalle = error instanceof ErrorUsuario ? error.message : 'No pude actualizar el calendario.';
    if (detalle !== ultimoErrorCalendario) anotar('aviso', `Calendario: ${detalle}`);
    ultimoErrorCalendario = detalle;
    // Se conservan las sesiones anteriores: mejor datos de hace un rato que ninguno.
    calendario = {
      ...calendario,
      error: error instanceof ErrorUsuario ? error.message : 'No pude actualizar el calendario.',
    };
    if (!(error instanceof ErrorUsuario)) {
      anotar('error', `Error inesperado leyendo el calendario: ${error?.message ?? error}`);
      console.error(error);
    }
  }
  avisarCambio();
}

// ───────────────────────── WhatsApp ─────────────────────────

function abrirEnlace(url) {
  if (!url.startsWith('https://wa.me/')) throw new Error('Enlace no permitido');
  esperarPerdidaDeFoco();
  if (process.env.BURBUJA_PRUEBA) {
    global.ultimoEnlace = url; // las pruebas automáticas lo leen en vez de abrir WhatsApp
    return;
  }
  shell.openExternal(url);
}

function buscarSesion(id) {
  for (const dia of construirEstado().dias) {
    const item = dia.items.find((i) => i.id === id);
    if (item) return item;
  }
  return null;
}

// ───────────────────────── Ventanas ─────────────────────────

function limitar(valor, minimo, maximo) {
  return Math.min(Math.max(valor, minimo), Math.max(minimo, maximo));
}

function ajustarADentro(limites) {
  const area = screen.getDisplayMatching(limites).workArea;
  return {
    x: limitar(limites.x, area.x, area.x + area.width - limites.width),
    y: limitar(limites.y, area.y, area.y + area.height - limites.height),
  };
}

function posicionInicial() {
  const guardada = ajustes().posicion;
  if (guardada && Number.isFinite(guardada.x) && Number.isFinite(guardada.y)) {
    return ajustarADentro({ ...guardada, width: TAMANO_BURBUJA, height: TAMANO_BURBUJA });
  }
  const area = screen.getPrimaryDisplay().workArea;
  return { x: area.x + area.width - TAMANO_BURBUJA - 24, y: area.y + 120 };
}

// Una ventana siempre es un cuadrado. Con esto la burbuja deja de serlo: fuera del círculo no se
// dibuja nada y el mouse pasa de largo hacia lo que haya debajo. (Solo Windows y Linux; en macOS
// no existe y la ventana ya es transparente, así que se ve igual.)
function aplicarFormaCircular(ventana) {
  if (typeof ventana.setShape !== 'function') return;
  try {
    ventana.setShape(rectangulosDeCirculo(TAMANO_BURBUJA));
  } catch (error) {
    console.warn('No se pudo dar forma circular a la burbuja:', error.message);
  }
}

// Todo lo que falle dentro de una ventana queda anotado en el cuaderno.
function vigilarVentana(ventana, nombre) {
  ventana.webContents.on('console-message', (evento) => {
    if (evento.level === 'error') {
      anotar('error', `${nombre}: ${evento.message} (${path.basename(evento.sourceId ?? '')}:${evento.lineNumber})`);
    }
  });
  ventana.webContents.on('render-process-gone', (_e, detalle) => anotar('error', `${nombre}: se cerró de golpe (${detalle.reason})`));
  ventana.webContents.on('did-fail-load', (_e, _codigo, descripcion) => anotar('error', `${nombre}: no pudo cargar (${descripcion})`));
}

function crearBurbuja() {
  const { x, y } = posicionInicial();
  burbuja = new BrowserWindow({
    x, y, width: TAMANO_BURBUJA, height: TAMANO_BURBUJA,
    frame: false, transparent: true, resizable: false, hasShadow: false,
    alwaysOnTop: true, skipTaskbar: true, fullscreenable: false,
    focusable: false, // apretar la burbuja no le quita el foco a lo que esté escribiendo
    show: false,
    webPreferences: preferenciasWeb(),
  });
  burbuja.setAlwaysOnTop(true, 'floating');
  burbuja.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  aplicarFormaCircular(burbuja);
  vigilarVentana(burbuja, 'Burbuja');
  burbuja.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  burbuja.webContents.on('will-navigate', (evento) => evento.preventDefault());
  burbuja.webContents.on('did-finish-load', () => pintarBurbuja(construirEstado().pendientes > 0, true));
  burbuja.loadFile(path.join(__dirname, 'renderer', 'burbuja.html'));
  burbuja.once('ready-to-show', () => { if (!burbujaOculta) burbuja.showInactive(); });
}

function crearPanel() {
  panel = new BrowserWindow({
    width: PANEL_ANCHO, height: PANEL_ALTO,
    frame: false, transparent: true, resizable: false, hasShadow: false,
    alwaysOnTop: true, skipTaskbar: true, fullscreenable: false,
    show: false,
    webPreferences: preferenciasWeb(),
  });
  panel.setAlwaysOnTop(true, 'floating');
  panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  vigilarVentana(panel, 'Panel');
  panel.on('blur', alPerderFoco);
  panel.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  panel.webContents.on('will-navigate', (evento) => evento.preventDefault());
  panel.loadFile(path.join(__dirname, 'renderer', 'panel.html'));
}

// El panel se abre pegado a la burbuja sin taparla: debajo si cabe, si no arriba,
// y si no cabe en vertical (burbuja a media altura de una pantalla baja), al costado.
function posicionDelPanel() {
  const b = burbuja.getBounds();
  const area = screen.getDisplayMatching(b).workArea;
  const ancho = PANEL_ANCHO;
  const alto = PANEL_ALTO;
  const hueco = 8;
  const enLaDerecha = b.x + b.width / 2 > area.x + area.width / 2;
  const xAlineada = enLaDerecha ? b.x + b.width - ancho : b.x;

  let x;
  let y;
  if (b.y + b.height + hueco + alto <= area.y + area.height) {
    x = xAlineada;
    y = b.y + b.height + hueco;
  } else if (b.y - hueco - alto >= area.y) {
    x = xAlineada;
    y = b.y - hueco - alto;
  } else {
    x = enLaDerecha ? b.x - hueco - ancho : b.x + b.width + hueco;
    y = b.y;
  }
  x = limitar(x, area.x, area.x + area.width - ancho);
  y = limitar(y, area.y, area.y + area.height - alto);
  return { x: Math.round(x), y: Math.round(y) };
}

const panelVisible = () => Boolean(panel && !panel.isDestroyed() && panel.isVisible());

// Un clic fuera del panel (en cualquier otra ventana o en el escritorio) le quita el foco: el panel se oculta
// y queda solo la burbuja. No se oculta si el foco se fue por algo que hizo la propia aplicación: una ventana
// de «Guardar» abierta encima, o WhatsApp / una carpeta que ella misma abrió (ahí el panel sigue esperando
// que se responda «¿Lo enviaste?»). Si el panel se abrió solo y nadie lo ha tocado, nunca tuvo el foco:
// se cierra con la burbuja o después de usarlo.
function alPerderFoco() {
  if (dialogosAbiertos > 0 || !panelVisible()) return;
  if (ignorarPerdidaDeFoco) { ignorarPerdidaDeFoco = false; return; }
  ocultadoPorClicAfueraEn = Date.now();
  panel.hide();
}

// Se llama justo antes de abrir algo afuera (WhatsApp, una carpeta): lo próximo que pase con el foco es esperado.
function esperarPerdidaDeFoco() {
  ignorarPerdidaDeFoco = true;
  clearTimeout(temporizadorFoco);
  temporizadorFoco = setTimeout(() => { ignorarPerdidaDeFoco = false; }, 20 * 1000);
}

function abrirPanel({ sinRobarFoco = false } = {}) {
  mostrarBurbuja('se pidió abrir el panel'); // el panel se abre pegado a la burbuja
  ocultadoPorClicAfueraEn = 0;
  if (!panel || panel.isDestroyed()) crearPanel();
  const { x, y } = posicionDelPanel();
  panel.setBounds({ x, y, width: PANEL_ANCHO, height: PANEL_ALTO });
  if (sinRobarFoco) panel.showInactive();
  else panel.show();
  panel.webContents.send('panel:mostrado');
  avisarCambio();
  const antiguedad = Date.now() - new Date(calendario.actualizadoEn ?? 0).getTime();
  if (!modoDemo() && antiguedad > 2 * 60 * 1000) refrescarCalendario();
}

function cerrarPanel() {
  if (panelVisible()) panel.hide();
}

// La burbuja se aclara cuando el mouse pasa cerca, para no tapar lo que hay debajo.
// Si el mouse se queda encima unos instantes, vuelve a verse sólida (para poder hacerle clic).
// Si se queda encima 3 segundos sin hacer clic, se aclara otra vez y deja pasar los clics a lo
// que hay detrás de ella, sin moverse. Al sacar el mouse del círculo vuelve a responder normal.
// Un clic, un arrastre o un botón apretado sobre ella reinician la cuenta.
function vigilarMouse() {
  setInterval(() => {
    if (!burbuja || burbuja.isDestroyed()) return;
    const ocupada = Boolean(arrastre) || panelVisible() || presionada;
    let distancia = Infinity;
    if (!ocupada) {
      const p = screen.getCursorScreenPoint();
      const b = burbuja.getBounds();
      distancia = distanciaAlCirculo(
        p, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, TAMANO_BURBUJA / 2,
      );
    }
    if (ocupada || distancia > 0) sobreDesde = null;
    else sobreDesde ??= Date.now();
    const { transparente, atravesar } = comportamientoDeLaBurbuja({
      distancia,
      esperaEncimaMs: sobreDesde === null ? 0 : Date.now() - sobreDesde,
      ocupada,
      radioTransparencia: RADIO_TRANSPARENCIA,
      esperaSolidaMs: ESPERA_SOLIDA_MS,
      esperaAtravesarMs: ESPERA_ATRAVESAR_MS,
    });
    if (atravesar !== atraviesa) {
      atraviesa = atravesar;
      burbuja.setIgnoreMouseEvents(atraviesa);
    }
    if (transparente !== cerca) {
      cerca = transparente;
      burbuja.webContents.send('burbuja:cerca', cerca);
    }
  }, 100);
}

// ───────────────────────── Historial: una copia por día ─────────────────────────

function copiaDelDia() {
  try {
    const id = historial.guardarDiaria(almacen.datos, new Date(), app.getVersion());
    if (id) {
      anotar('copia', `Copia del día ${id} guardada (${almacen.datos.pacientes.length} pacientes, ${almacen.datos.mejoras.length} notas)`);
    }
  } catch (error) {
    anotar('error', `No pude guardar la copia del día: ${error?.message ?? error}`);
  }
}

// ───────────────────────── Aviso del día ─────────────────────────

function revisarAvisoDelDia() {
  if (!ajustes().avisoDiario) return;
  const ahora = new Date();
  if (almacen.datos.ultimoAviso === claveDia(ahora)) return;
  if (hora(ahora) < ajustes().horaAviso) return;
  if (construirEstado().pendientes === 0) return;
  almacen.datos.ultimoAviso = claveDia(ahora);
  almacen.guardar();
  abrirPanel({ sinRobarFoco: true });
}

// Solo en la aplicación instalada: con `npm start` no se registra nada en el sistema.
function aplicarInicioAutomatico() {
  if (!app.isPackaged) return;
  // `args` (Windows): así la aplicación sabe que la abrió el sistema al encender el computador.
  app.setLoginItemSettings({ openAtLogin: Boolean(ajustes().abrirAlIniciar), args: [ARGUMENTO_AL_INICIAR] });
}

function cambiarInicioAutomatico(activo) {
  ajustes().abrirAlIniciar = Boolean(activo);
  almacen.guardar();
  aplicarInicioAutomatico();
  avisarCambio();
}

// ───────────────────────── Mensajes de la ventana ─────────────────────────

function registrarMensajes() {
  ipcMain.handle('estado:obtener', () => construirEstado());

  ipcMain.handle('estado:actualizar', async () => {
    await refrescarCalendario();
    return construirEstado();
  });

  ipcMain.handle('recordatorio:enviar', (_e, id) => {
    const item = buscarSesion(id);
    if (!item || item.estado !== 'listo') return construirEstado();
    const demo = modoDemo();
    const paciente = (demo ? PACIENTES_DEMO : almacen.datos.pacientes).find((p) => p.id === item.paciente.id);
    if (!paciente) return construirEstado();
    abrirEnlace(construirEnlaceWhatsApp(demo ? '' : paciente.telefono, item.mensaje));
    // Abrir WhatsApp NO es enviar: la aplicación no puede saber si se apretó «enviar». Se queda
    // esperando y se lo pregunta a Adriano (recordatorio:confirmar / recordatorio:cancelar).
    abiertos[id] = new Date().toISOString();
    anotar('info', 'Se abrió WhatsApp con un recordatorio; falta que se confirme el envío');
    return avisarCambio();
  });

  ipcMain.handle('recordatorio:confirmar', (_e, id) => {
    id = String(id);
    const abierto = abiertos[id];
    delete abiertos[id];
    if (!abierto) return construirEstado(); // ya se confirmó, o la aplicación se reinició
    if (modoDemo()) enviadosDemo[id] = abierto;
    else {
      almacen.datos.enviados[id] = abierto;
      almacen.limpiarEnviados();
      almacen.guardar();
    }
    anotar('info', 'Recordatorio confirmado como enviado');
    return avisarCambio();
  });

  // «Todavía no»: no se marca nada y vuelve el botón de enviar.
  ipcMain.handle('recordatorio:cancelar', (_e, id) => {
    delete abiertos[String(id)];
    return avisarCambio();
  });

  ipcMain.handle('recordatorio:desmarcar', (_e, id) => {
    delete abiertos[String(id)];
    if (modoDemo()) delete enviadosDemo[id];
    else {
      delete almacen.datos.enviados[id];
      almacen.guardar();
    }
    return avisarCambio();
  });

  ipcMain.handle('telefono:validar', (_e, texto, pais) => normalizarTelefono(texto, pais ?? ajustes().pais));

  ipcMain.handle('paciente:guardar', (_e, datos) => {
    if (modoDemo()) {
      return { ok: false, error: 'En el modo demostración no se pueden guardar pacientes. Conecta tu calendario en Ajustes.' };
    }
    const revisado = validarPaciente(datos, ajustes().pais);
    if (!revisado.ok) return revisado;

    const { nombre, telefono, alias } = revisado;
    const lista = almacen.datos.pacientes;
    if (datos.id) {
      const existente = lista.find((p) => p.id === datos.id);
      if (!existente) return { ok: false, error: 'No encontré a ese paciente.' };
      Object.assign(existente, { nombre, telefono, alias });
    } else {
      lista.push({ id: crypto.randomUUID(), nombre, telefono, alias });
    }
    almacen.guardar();
    return { ok: true, estado: avisarCambio() };
  });

  ipcMain.handle('paciente:borrar', (_e, id) => {
    if (modoDemo()) return construirEstado();
    almacen.datos.pacientes = almacen.datos.pacientes.filter((p) => p.id !== id);
    almacen.guardar();
    return avisarCambio();
  });

  ipcMain.handle('evento:ignorar', (_e, titulo) => {
    const clave = normalizarTexto(titulo);
    if (!modoDemo() && clave && !almacen.datos.ignorados.includes(clave)) {
      almacen.datos.ignorados.push(clave);
      almacen.guardar();
    }
    return avisarCambio();
  });

  ipcMain.handle('mensaje:vistaPrevia', (_e, plantilla) => {
    const ahora = new Date();
    const manana = sumarDias(inicioDelDia(ahora), 1);
    manana.setHours(10, 0, 0, 0);
    return armarMensaje(String(plantilla ?? ''), { nombre: 'Pepito Pérez', fecha: manana, ahora });
  });

  ipcMain.handle('ajustes:guardar', async (_e, nuevos) => {
    const mensaje = String(nuevos?.mensaje ?? '').trim() || PLANTILLA_POR_DEFECTO;
    if (mensaje.length > 600) return { ok: false, error: 'El mensaje es demasiado largo.' };
    const horaAviso = String(nuevos?.horaAviso ?? '');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(horaAviso)) {
      return { ok: false, error: 'La hora del aviso no es válida.' };
    }
    const pais = String(nuevos?.pais ?? '');
    if (!buscarPais(pais)) return { ok: false, error: 'Elige un país de la lista.' };

    const direccion = String(nuevos?.calendarioUrl ?? '').trim();
    if (direccion) {
      try {
        calendario = await cargarCalendario(direccion);
        ajustes().calendarioCifrado = cifrar(direccion, safeStorage);
      } catch (error) {
        const detalle = error instanceof ErrorUsuario ? error.message : 'Ocurrió un error inesperado.';
        return { ok: false, error: `No pude leer ese calendario. ${detalle}` };
      }
    }

    Object.assign(ajustes(), {
      mensaje, horaAviso, pais,
      avisoDiario: Boolean(nuevos?.avisoDiario),
      abrirAlIniciar: Boolean(nuevos?.abrirAlIniciar),
    });
    almacen.guardar();
    aplicarInicioAutomatico();
    return { ok: true, estado: avisarCambio() };
  });

  // ── Para Bruno: notas de mejoras ──

  ipcMain.handle('mejoras:agregar', (_e, texto) => {
    const r = mejoras.agregarNota(almacen.datos.mejoras, texto);
    if (!r.ok) return r;
    almacen.guardar();
    anotar('info', `Nota nueva para Bruno (${almacen.datos.mejoras.length} en total)`);
    return { ok: true, estado: avisarCambio() };
  });

  // El WhatsApp de Bruno no viene en el código: Adriano lo escribe una vez y queda solo en este
  // computador. Texto vacío = quitarlo. En el registro nunca se anota el número.
  ipcMain.handle('bruno:guardar-numero', (_e, texto, pais) => {
    if (!String(texto ?? '').trim()) {
      ajustes().whatsappBruno = '';
      almacen.guardar();
      anotar('info', 'Se quitó el WhatsApp de Bruno');
      return { ok: true, estado: avisarCambio() };
    }
    const r = normalizarTelefono(texto, pais ?? ajustes().pais);
    if (!r.ok) return r;
    ajustes().whatsappBruno = r.digitos;
    almacen.guardar();
    anotar('info', 'Se guardó el WhatsApp de Bruno');
    return { ok: true, estado: avisarCambio() };
  });

  const FALTA_NUMERO = { ok: false, faltaNumero: true, error: 'Falta el WhatsApp de Bruno: escríbelo una vez y queda guardado en este computador.' };

  ipcMain.handle('mejoras:borrar', (_e, id) => {
    if (mejoras.borrarPendiente(almacen.datos.mejoras, String(id))) almacen.guardar();
    return avisarCambio();
  });

  // Abre WhatsApp con las notas pendientes. NO las marca como enviadas: la aplicación no puede
  // saber si realmente se apretó «enviar», así que se lo pregunta a Adriano (mejoras:marcar-enviadas).
  ipcMain.handle('mejoras:whatsapp', () => {
    const numero = ajustes().whatsappBruno;
    if (!numero) return FALTA_NUMERO;
    const m = mejoras.mensajeParaBruno({ mejoras: almacen.datos.mejoras, version: app.getVersion(), numero });
    if (!m.ids.length) return { ok: false, error: 'No hay notas pendientes para enviar.' };
    abrirEnlace(m.enlace);
    anotar('info', `Se abrió WhatsApp con ${m.ids.length} nota(s) para Bruno`);
    return { ok: true, ids: m.ids, quedan: m.quedan, cortadas: m.cortadas.length };
  });

  ipcMain.handle('mejoras:marcar-enviadas', (_e, ids) => {
    if (!Array.isArray(ids)) return construirEstado();
    const cuantas = mejoras.marcarEnviadas(almacen.datos.mejoras, ids.map(String));
    if (cuantas) {
      almacen.guardar();
      anotar('info', `${cuantas} nota(s) marcadas como enviadas a Bruno`);
    }
    return avisarCambio();
  });

  // ── Historial: copias diarias y volver atrás ──

  ipcMain.handle('historial:listar', () => historial.listar());

  ipcMain.handle('historial:copiar-ahora', () => {
    historial.guardarExtra('manual', almacen.datos, new Date(), app.getVersion());
    anotar('copia', 'Copia manual guardada');
    return historial.listar();
  });

  ipcMain.handle('historial:restaurar', (_e, id) => {
    try {
      const copia = historial.leer(String(id));
      // Antes de volver atrás se guarda cómo está todo ahora, por si fue un error.
      historial.guardarExtra('antes-de-volver', almacen.datos, new Date(), app.getVersion());
      aplicarCopia(almacen.datos, copia);
      almacen.guardar();
      anotar('aviso', `Se volvió atrás a la copia ${id}`);
      return { ok: true, estado: avisarCambio(), copias: historial.listar() };
    } catch (error) {
      anotar('error', `No pude volver a la copia ${id}: ${error?.message ?? error}`);
      return { ok: false, error: 'No pude volver a esa copia. Tus datos de ahora no se tocaron.' };
    }
  });

  // ── Exportar la aplicación para Bruno ──

  ipcMain.handle('exportar:guardar', async (_e, conDatos) => {
    try {
      const ahora = new Date();
      const nombre = nombreDelArchivo(ahora, Boolean(conDatos));
      let destino;
      if (process.env.BURBUJA_EXPORTAR_A) {
        destino = path.join(process.env.BURBUJA_EXPORTAR_A, nombre); // las pruebas automáticas no abren ventanas
      } else {
        dialogosAbiertos += 1; // el panel pierde el foco mientras esta ventana está encima: no es un clic afuera
        let r;
        try {
          r = await dialog.showSaveDialog(panel, {
            title: 'Guardar la exportación para Bruno',
            defaultPath: path.join(app.getPath('desktop'), nombre),
            filters: [{ name: 'Archivo ZIP', extensions: ['zip'] }],
          });
        } finally {
          dialogosAbiertos -= 1;
        }
        if (r.canceled || !r.filePath) return { ok: false, cancelado: true };
        destino = r.filePath;
      }
      const archivos = armarExportacion({
        conDatos: Boolean(conDatos),
        ahora,
        version: app.getVersion(),
        plataforma: `${process.platform} ${process.arch}, Electron ${process.versions.electron}`,
        datos: almacen.datos,
        calendarioConectado: !modoDemo(),
        registroTexto: registro.leer(),
        fuente: leerCodigoFuente(app.getAppPath()),
        copias: conDatos ? historial.contenidos() : [],
      });
      fs.writeFileSync(destino, zip.crearZip(archivos, ahora));
      ultimaExportacion = destino;
      anotar('info', `Exportación guardada ${conDatos ? 'CON' : 'sin'} datos de pacientes`);
      return { ok: true, nombre: path.basename(destino), carpeta: path.dirname(destino) };
    } catch (error) {
      anotar('error', `No pude exportar: ${error?.message ?? error}`);
      return { ok: false, error: 'No pude guardar el archivo. Prueba con otra carpeta, por ejemplo el Escritorio.' };
    }
  });

  ipcMain.handle('exportar:mostrar', () => {
    if (!ultimaExportacion) return false;
    if (process.env.BURBUJA_PRUEBA) global.ultimaMostrada = ultimaExportacion;
    else {
      esperarPerdidaDeFoco();
      shell.showItemInFolder(ultimaExportacion);
    }
    return true;
  });

  ipcMain.handle('exportar:whatsapp', (_e, conDatos) => {
    const numero = ajustes().whatsappBruno;
    if (!numero) return FALTA_NUMERO;
    abrirEnlace(mejoras.mensajeDeExportacion({ conDatos: Boolean(conDatos), version: app.getVersion(), numero }));
    anotar('info', 'Se abrió WhatsApp para avisarle a Bruno de la exportación');
    return { ok: true };
  });

  ipcMain.on('panel:cerrar', cerrarPanel);
  ipcMain.on('app:salir', () => app.quit());

  ipcMain.on('burbuja:click', () => {
    if (panelVisible()) cerrarPanel();
    // Si el panel se acaba de ocultar porque este mismo clic le quitó el foco, el clic era para cerrarlo.
    else if (Date.now() - ocultadoPorClicAfueraEn < 300) ocultadoPorClicAfueraEn = 0;
    else abrirPanel();
  });
  // Hay un botón apretado sobre la burbuja: mientras dure, no se la deja atravesar (ver vigilarMouse).
  ipcMain.on('burbuja:presion', (_e, apretada) => { presionada = apretada === true; });

  ipcMain.on('burbuja:arrastrar-inicio', () => {
    arrastre = burbuja.getBounds();
    cerrarPanel();
  });
  ipcMain.on('burbuja:arrastrar-mover', (_e, dx, dy) => {
    if (!arrastre || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
    burbuja.setBounds({
      x: Math.round(arrastre.x + dx), y: Math.round(arrastre.y + dy),
      width: TAMANO_BURBUJA, height: TAMANO_BURBUJA,
    });
  });
  ipcMain.on('burbuja:arrastrar-fin', () => {
    if (!arrastre) return;
    arrastre = null;
    const { x, y } = ajustarADentro(burbuja.getBounds());
    burbuja.setBounds({ x, y, width: TAMANO_BURBUJA, height: TAMANO_BURBUJA });
    ajustes().posicion = { x, y };
    almacen.guardar();
  });

  ipcMain.on('burbuja:menu', () => {
    Menu.buildFromTemplate([
      { label: 'Abrir recordatorios', click: () => abrirPanel() },
      { label: 'Actualizar calendario', click: () => refrescarCalendario() },
      { type: 'separator' },
      ...(app.isPackaged
        ? [{
          label: 'Abrir al encender el computador', type: 'checkbox', checked: Boolean(ajustes().abrirAlIniciar),
          click: (item) => cambiarInicioAutomatico(item.checked),
        }]
        : []),
      { label: 'Cerrar la burbuja', click: () => app.quit() },
    ]).popup({ window: burbuja });
  });
}

// ───────────────────────── Inicio ─────────────────────────

function iniciar() {
  almacen = new Almacen(app.getPath('userData'));
  historial = new Historial(app.getPath('userData'));
  registro = new Registro(app.getPath('userData'));
  anotar('info', `La aplicación se abrió (versión ${app.getVersion()}, ${process.platform} ${process.arch})`);
  copiaDelDia();
  if (process.platform === 'darwin') app.dock?.hide();

  let abiertaAlEncender = false;
  try { abiertaAlEncender = app.getLoginItemSettings().wasOpenedAtLogin; } catch { /* no disponible en Linux */ }
  alIniciarSesion = process.argv.includes(ARGUMENTO_AL_INICIAR) || abiertaAlEncender;
  // Sin calendario todavía (primera vez) se ve siempre, para que se pueda configurar.
  burbujaOculta = alIniciarSesion && !modoDemo();
  if (burbujaOculta) anotar('info', 'Se abrió al encender el computador: la burbuja espera a leer el calendario y aparece solo si hay algo por enviar');

  registrarMensajes();
  crearBurbuja();
  vigilarMouse();
  aplicarInicioAutomatico();

  if (process.env.BURBUJA_PRUEBA) {
    global.burbujaPrueba = {
      construirEstado, abrirPanel, cerrarPanel, revisarAvisoDelDia, refrescarCalendario, copiaDelDia,
      burbujaVisible: () => Boolean(burbuja && !burbuja.isDestroyed() && burbuja.isVisible()),
    };
  }

  refrescarCalendario().finally(revisarAvisoDelDia);
  setInterval(refrescarCalendario, REFRESCO_MS);
  setInterval(revisarAvisoDelDia, 60 * 1000);
  setInterval(() => actualizarBurbuja(), 60 * 1000); // al cambiar el día, «mañana» es otro
  setInterval(copiaDelDia, 60 * 60 * 1000); // si la burbuja queda abierta varios días, igual hay una copia por día
  powerMonitor.on('resume', () => {
    copiaDelDia();
    refrescarCalendario().finally(revisarAvisoDelDia);
  });

  app.on('second-instance', () => abrirPanel());
  app.on('window-all-closed', () => {}); // la burbuja sigue viva aunque se cierre el panel
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(iniciar);
}
