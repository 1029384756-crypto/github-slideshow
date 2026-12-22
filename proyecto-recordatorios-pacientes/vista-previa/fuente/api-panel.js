'use strict';

// Simula en el navegador lo que en la aplicación real hace main.js: guardar pacientes,
// leer el calendario y abrir WhatsApp. El panel (renderer/panel.js) es el mismo archivo
// de la aplicación y no sabe la diferencia.
//
// Todo el cálculo (qué sesiones salen, qué mensaje se arma, qué teléfonos valen) usa los
// mismos módulos de app/src/lib. Aquí solo se simula lo que toca el exterior.
(() => {
  const { construirEstado } = window.registro.estado;
  const { buscarPais } = window.registro.paises;
  const { validarPaciente } = window.registro.pacientes;
  const { construirEnlaceWhatsApp, normalizarTelefono } = window.registro.telefono;
  const { PLANTILLA_POR_DEFECTO, armarMensaje, normalizarTexto } = window.registro.recordatorios;
  const { PACIENTES_DEMO, sesionesDemo } = window.registro.demo;
  const { inicioDelDia, sumarDias, claveDia } = window.registro.fechas;
  const mejoras = window.registro.mejoras;

  const datos = {
    ajustes: { mensaje: PLANTILLA_POR_DEFECTO, horaAviso: '08:00', avisoDiario: true, pais: 'CL', whatsappBruno: '', abrirAlIniciar: true },
    pacientes: [],
    enviados: {},
    ignorados: [],
    mejoras: [],
  };
  // Historial de la vista previa: vive en memoria (en la aplicación real son archivos en la carpeta de datos).
  const copias = [];
  const instantanea = () => JSON.parse(JSON.stringify({
    pacientes: datos.pacientes, enviados: datos.enviados, ignorados: datos.ignorados,
    ajustes: { mensaje: datos.ajustes.mensaje, horaAviso: datos.ajustes.horaAviso, avisoDiario: datos.ajustes.avisoDiario, pais: datos.ajustes.pais },
  }));
  const guardarCopia = (motivo, ahora = new Date()) => {
    const dos = (n) => String(n).padStart(2, '0');
    const sufijo = motivo === 'diaria' ? '' : `-${dos(ahora.getHours())}${dos(ahora.getMinutes())}${dos(ahora.getSeconds())}-${motivo}`;
    copias.push({ id: `${claveDia(ahora)}${sufijo}`, fecha: claveDia(ahora), motivo, creadoEn: ahora.toISOString(), datos: instantanea() });
  };
  const listaDeCopias = () => [...copias]
    .sort((a, b) => (a.id < b.id ? 1 : -1))
    .map((c) => ({ id: c.id, fecha: c.fecha, motivo: c.motivo, creadoEn: c.creadoEn, version: '0.2.3', pacientes: c.datos.pacientes.length }));
  // Ya hay copias de los días anteriores, como si la aplicación llevara varios días abierta.
  for (let atras = 3; atras >= 1; atras -= 1) {
    const dia = sumarDias(new Date(), -atras);
    dia.setHours(8, 5, 0, 0);
    copias.push({ id: claveDia(dia), fecha: claveDia(dia), motivo: 'diaria', creadoEn: dia.toISOString(), datos: { pacientes: [], enviados: {}, ignorados: [], ajustes: { mensaje: PLANTILLA_POR_DEFECTO, horaAviso: '08:00', avisoDiario: false, pais: 'CL' } } });
  }
  guardarCopia('diaria');
  let ultimaExportacionConDatos = false;
  const enviadosDemo = {};
  const abiertos = {}; // WhatsApp abierto, esperando que se confirme el envío
  let conectado = false;
  let calendario = { sesiones: [], error: null, actualizadoEn: null };
  let alCambiarEstado = () => {};
  let alMostrarPanel = () => {};

  const aviso = (mensaje) => parent.postMessage({ ...mensaje }, '*');
  const estado = () => construirEstado({
    // `empaquetada`: la aplicación real instalada, que es donde existe la opción de abrir al encender.
    ahora: new Date(), demo: !conectado, datos, enviadosDemo, abiertos, calendario, empaquetada: true, version: '0.2.3', diasAdelante: 7,
  });
  // La burbuja se pone verde mientras haya recordatorios por enviar (igual que en la aplicación real).
  const avisarPendientes = (actual) => aviso({ t: 'pendientes', v: actual.pendientes > 0 });
  const cambio = () => {
    const actual = estado();
    alCambiarEstado(actual);
    avisarPendientes(actual);
    return actual;
  };

  function buscarSesion(id) {
    for (const dia of estado().dias) {
      const item = dia.items.find((i) => i.id === id);
      if (item) return item;
    }
    return null;
  }

  window.api = {
    obtenerEstado: async () => { const actual = estado(); avisarPendientes(actual); return actual; },
    actualizar: async () => {
      if (conectado) calendario = { ...calendario, actualizadoEn: new Date().toISOString() };
      return cambio();
    },

    enviar: async (id) => {
      const item = buscarSesion(id);
      if (!item || item.estado !== 'listo') return estado();
      const lista = conectado ? datos.pacientes : PACIENTES_DEMO;
      const paciente = lista.find((p) => p.id === item.paciente.id);
      const enlace = construirEnlaceWhatsApp(conectado ? paciente.telefono : '', item.mensaje);
      aviso({
        t: 'whatsapp', enlace, texto: item.mensaje, nombre: item.paciente.nombre,
        telefono: conectado ? `+${paciente.telefono}` : null,
      });
      abiertos[id] = new Date().toISOString(); // se abrió WhatsApp: falta que se confirme el envío
      return cambio();
    },
    confirmarEnvio: async (id) => {
      const abierto = abiertos[id];
      delete abiertos[id];
      if (!abierto) return estado();
      if (conectado) datos.enviados[id] = abierto;
      else enviadosDemo[id] = abierto;
      return cambio();
    },
    cancelarEnvio: async (id) => {
      delete abiertos[id];
      return cambio();
    },
    desmarcar: async (id) => {
      delete abiertos[id];
      delete (conectado ? datos.enviados : enviadosDemo)[id];
      return cambio();
    },

    validarTelefono: async (texto, pais) => normalizarTelefono(texto, pais ?? datos.ajustes.pais),

    guardarPaciente: async (entrada) => {
      if (!conectado) {
        return { ok: false, error: 'En el modo demostración no se pueden guardar pacientes. Conecta tu calendario en Ajustes.' };
      }
      const revisado = validarPaciente(entrada, datos.ajustes.pais);
      if (!revisado.ok) return revisado;
      const { nombre, telefono, alias } = revisado;
      if (entrada.id) {
        const existente = datos.pacientes.find((p) => p.id === entrada.id);
        if (!existente) return { ok: false, error: 'No encontré a ese paciente.' };
        Object.assign(existente, { nombre, telefono, alias });
      } else {
        datos.pacientes.push({ id: crypto.randomUUID(), nombre, telefono, alias });
      }
      return { ok: true, estado: cambio() };
    },
    borrarPaciente: async (id) => {
      if (conectado) datos.pacientes = datos.pacientes.filter((p) => p.id !== id);
      return cambio();
    },
    ignorarEvento: async (titulo) => {
      const clave = normalizarTexto(titulo);
      if (conectado && clave && !datos.ignorados.includes(clave)) datos.ignorados.push(clave);
      return cambio();
    },

    vistaPreviaMensaje: async (plantilla) => {
      const ahora = new Date();
      const manana = sumarDias(inicioDelDia(ahora), 1);
      manana.setHours(10, 0, 0, 0);
      return armarMensaje(String(plantilla ?? ''), { nombre: 'Pepito Pérez', fecha: manana, ahora });
    },

    guardarAjustes: async (nuevos) => {
      const mensaje = String(nuevos?.mensaje ?? '').trim() || PLANTILLA_POR_DEFECTO;
      if (mensaje.length > 600) return { ok: false, error: 'El mensaje es demasiado largo.' };
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(nuevos?.horaAviso ?? ''))) {
        return { ok: false, error: 'La hora del aviso no es válida.' };
      }
      const pais = String(nuevos?.pais ?? '');
      if (!buscarPais(pais)) return { ok: false, error: 'Elige un país de la lista.' };

      const direccion = String(nuevos?.calendarioUrl ?? '').trim();
      if (direccion) {
        if (!/^(https:|webcal:)\/\//i.test(direccion)) {
          return { ok: false, error: 'No pude leer ese calendario. La dirección tiene que empezar con https:// o webcal://.' };
        }
        // En la aplicación real aquí se descarga el calendario de Google. En la vista previa
        // se simula con las mismas sesiones de ejemplo, pero sin pacientes registrados.
        conectado = true;
        calendario = { sesiones: sesionesDemo(new Date()), error: null, actualizadoEn: new Date().toISOString() };
      }
      Object.assign(datos.ajustes, {
        mensaje, horaAviso: nuevos.horaAviso, pais,
        avisoDiario: Boolean(nuevos?.avisoDiario), abrirAlIniciar: Boolean(nuevos?.abrirAlIniciar),
      });
      return { ok: true, estado: cambio() };
    },

    // ── Para Bruno ──
    agregarMejora: async (texto) => {
      const r = mejoras.agregarNota(datos.mejoras, texto);
      return r.ok ? { ok: true, estado: cambio() } : r;
    },
    borrarMejora: async (id) => {
      mejoras.borrarPendiente(datos.mejoras, String(id));
      return cambio();
    },
    // El número de Bruno no viene en el código: se escribe una vez (aquí solo dura mientras la página está abierta).
    guardarNumeroBruno: async (texto, pais) => {
      if (!String(texto ?? '').trim()) {
        datos.ajustes.whatsappBruno = '';
        return { ok: true, estado: cambio() };
      }
      const r = normalizarTelefono(texto, pais ?? datos.ajustes.pais);
      if (!r.ok) return r;
      datos.ajustes.whatsappBruno = r.digitos;
      return { ok: true, estado: cambio() };
    },
    enviarMejorasPorWhatsApp: async () => {
      const numero = datos.ajustes.whatsappBruno;
      if (!numero) return { ok: false, faltaNumero: true, error: 'Falta el WhatsApp de Bruno: escríbelo una vez y queda guardado en este computador.' };
      const m = mejoras.mensajeParaBruno({ mejoras: datos.mejoras, version: '0.2.3', numero });
      if (!m.ids.length) return { ok: false, error: 'No hay notas pendientes para enviar.' };
      aviso({ t: 'whatsapp', enlace: m.enlace, texto: m.texto, nombre: 'Bruno', telefono: `+${numero}` });
      return { ok: true, ids: m.ids, quedan: m.quedan, cortadas: m.cortadas.length };
    },
    marcarMejorasEnviadas: async (ids) => {
      if (Array.isArray(ids)) mejoras.marcarEnviadas(datos.mejoras, ids.map(String));
      return cambio();
    },
    listarCopias: async () => listaDeCopias(),
    copiarAhora: async () => {
      guardarCopia('manual');
      return listaDeCopias();
    },
    restaurarCopia: async (id) => {
      const copia = copias.find((c) => c.id === id);
      if (!copia) return { ok: false, error: 'No pude volver a esa copia. Tus datos de ahora no se tocaron.' };
      guardarCopia('antes-de-volver');
      Object.assign(datos, {
        pacientes: JSON.parse(JSON.stringify(copia.datos.pacientes)),
        enviados: JSON.parse(JSON.stringify(copia.datos.enviados)),
        ignorados: JSON.parse(JSON.stringify(copia.datos.ignorados)),
      });
      Object.assign(datos.ajustes, copia.datos.ajustes);
      return { ok: true, estado: cambio(), copias: listaDeCopias() };
    },
    exportarAplicacion: async (conDatos) => {
      ultimaExportacionConDatos = Boolean(conDatos);
      const d = new Date();
      const nombre = `Burbuja-para-Bruno-${claveDia(d)}-${conDatos ? 'con-datos' : 'sin-datos'}.zip`;
      return { ok: true, nombre, carpeta: 'Escritorio (en la vista previa no se crea ningún archivo)' };
    },
    mostrarExportacion: async () => {
      aviso({ t: 'info', titulo: 'En la aplicación real se abriría la carpeta', texto: 'Se abre la carpeta del Escritorio con el archivo seleccionado.' });
      return true;
    },
    exportacionPorWhatsApp: async (conDatos) => {
      const numero = datos.ajustes.whatsappBruno;
      if (!numero) return { ok: false, faltaNumero: true, error: 'Falta el WhatsApp de Bruno: escríbelo una vez y queda guardado en este computador.' };
      const enlace = mejoras.mensajeDeExportacion({ conDatos: Boolean(conDatos ?? ultimaExportacionConDatos), version: '0.2.3', numero });
      aviso({ t: 'whatsapp', enlace, texto: decodeURIComponent(enlace.split('?text=')[1]), nombre: 'Bruno', telefono: `+${numero}` });
      return { ok: true };
    },

    cerrarPanel: () => aviso({ t: 'cerrar' }),
    salir: () => aviso({ t: 'salir' }),
    alCambiarEstado: (callback) => { alCambiarEstado = callback; },
    alMostrarPanel: (callback) => { alMostrarPanel = callback; },
  };

  addEventListener('message', (e) => {
    if (e.source === parent && e.data?.t === 'mostrado') alMostrarPanel();
  });
})();
