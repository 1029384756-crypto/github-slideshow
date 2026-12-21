'use strict';

const crypto = require('node:crypto');
const path = require('node:path');
const { app, BrowserWindow, Menu, ipcMain, net, powerMonitor, safeStorage, screen, shell } = require('electron');

const { Almacen } = require('./lib/almacen');
const { buscarPais } = require('./lib/paises');
const { leerSesiones } = require('./lib/calendario');
const { PACIENTES_DEMO } = require('./lib/demo');
const { construirEstado: calcularEstado } = require('./lib/estado');
const { claveDia, hora, inicioDelDia, sumarDias } = require('./lib/fechas');
const { distanciaAlCirculo, rectangulosDeCirculo } = require('./lib/forma');
const { validarPaciente } = require('./lib/pacientes');
const { PLANTILLA_POR_DEFECTO, armarMensaje, normalizarTexto } = require('./lib/recordatorios');
const { cifrar, descifrar } = require('./lib/secreto');
const { construirEnlaceWhatsApp, normalizarTelefono } = require('./lib/telefono');

const TAMANO_BURBUJA = 56; // ventana cuadrada que contiene el círculo de 48 px; la forma la recorta a círculo (ver aplicarFormaCircular)
const PANEL_ANCHO = 380;
const PANEL_ALTO = 560;
const RADIO_TRANSPARENCIA = 140; // a cuántos píxeles de la burbuja empieza a aclararse
const ESPERA_SOLIDA_MS = 400; // cuánto debe quedarse el mouse encima para que vuelva a verse sólida
const REFRESCO_MS = 10 * 60 * 1000;
// Si no se pudo leer el calendario (por ejemplo, al encender el computador todavía no hay internet),
// se vuelve a intentar pronto: 30 s, 1 min, 2 min, 4 min y luego cada 5 min hasta que funcione.
const REINTENTO_BASE_MS = process.env.BURBUJA_PRUEBA ? 150 : 30 * 1000;
const REINTENTO_MAXIMO_MS = process.env.BURBUJA_PRUEBA ? 600 : 5 * 60 * 1000;
const DIAS_ADELANTE = 7;

// Para las pruebas automáticas y para desarrollar sin tocar los datos reales.
if (process.env.BURBUJA_DATOS) app.setPath('userData', process.env.BURBUJA_DATOS);

class ErrorUsuario extends Error {}

let almacen = null;
let burbuja = null;
let panel = null;
let arrastre = null; // posición de la burbuja cuando empezó a arrastrarse
let calendario = { sesiones: [], error: null, actualizadoEn: null };
let cerca = false;
let sobreDesde = null;
let reintentos = 0;
let temporizadorReintento = null;
const enviadosDemo = {};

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
    calendario,
    empaquetada: app.isPackaged,
    diasAdelante: DIAS_ADELANTE,
  });
}

function avisarCambio() {
  const estado = construirEstado();
  if (panel && !panel.isDestroyed()) panel.webContents.send('estado:cambio', estado);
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
  } catch (error) {
    programarReintento();
    // Se conservan las sesiones anteriores: mejor datos de hace un rato que ninguno.
    calendario = {
      ...calendario,
      error: error instanceof ErrorUsuario ? error.message : 'No pude actualizar el calendario.',
    };
    if (!(error instanceof ErrorUsuario)) console.error(error);
  }
  avisarCambio();
}

// ───────────────────────── WhatsApp ─────────────────────────

function abrirEnlace(url) {
  if (!url.startsWith('https://wa.me/')) throw new Error('Enlace no permitido');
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
  burbuja.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  burbuja.webContents.on('will-navigate', (evento) => evento.preventDefault());
  burbuja.loadFile(path.join(__dirname, 'renderer', 'burbuja.html'));
  burbuja.once('ready-to-show', () => burbuja.showInactive());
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

function abrirPanel({ sinRobarFoco = false } = {}) {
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

// La burbuja se aclara cuando el mouse pasa cerca, para no tapar lo que hay
// debajo. Si el mouse se queda encima unos instantes, vuelve a verse sólida.
function vigilarMouse() {
  setInterval(() => {
    if (!burbuja || burbuja.isDestroyed()) return;
    let transparente = false;
    if (!arrastre && !panelVisible()) {
      const p = screen.getCursorScreenPoint();
      const b = burbuja.getBounds();
      const distancia = distanciaAlCirculo(
        p, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, TAMANO_BURBUJA / 2,
      );
      if (distancia === 0) {
        sobreDesde ??= Date.now();
        transparente = Date.now() - sobreDesde < ESPERA_SOLIDA_MS;
      } else {
        sobreDesde = null;
        transparente = distancia < RADIO_TRANSPARENCIA;
      }
    } else {
      sobreDesde = null;
    }
    if (transparente !== cerca) {
      cerca = transparente;
      burbuja.webContents.send('burbuja:cerca', cerca);
    }
  }, 100);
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
  app.setLoginItemSettings({ openAtLogin: Boolean(ajustes().abrirAlIniciar) });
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
    const marca = new Date().toISOString();
    if (demo) enviadosDemo[id] = marca;
    else {
      almacen.datos.enviados[id] = marca;
      almacen.limpiarEnviados();
      almacen.guardar();
    }
    return avisarCambio();
  });

  ipcMain.handle('recordatorio:desmarcar', (_e, id) => {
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

  ipcMain.on('panel:cerrar', cerrarPanel);
  ipcMain.on('app:salir', () => app.quit());

  ipcMain.on('burbuja:click', () => (panelVisible() ? cerrarPanel() : abrirPanel()));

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
  if (process.platform === 'darwin') app.dock?.hide();

  registrarMensajes();
  crearBurbuja();
  vigilarMouse();
  aplicarInicioAutomatico();

  if (process.env.BURBUJA_PRUEBA) {
    global.burbujaPrueba = { construirEstado, abrirPanel, cerrarPanel, revisarAvisoDelDia, refrescarCalendario };
  }

  refrescarCalendario().finally(revisarAvisoDelDia);
  setInterval(refrescarCalendario, REFRESCO_MS);
  setInterval(revisarAvisoDelDia, 60 * 1000);
  powerMonitor.on('resume', () => refrescarCalendario().finally(revisarAvisoDelDia));

  app.on('second-instance', () => abrirPanel());
  app.on('window-all-closed', () => {}); // la burbuja sigue viva aunque se cierre el panel
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(iniciar);
}
