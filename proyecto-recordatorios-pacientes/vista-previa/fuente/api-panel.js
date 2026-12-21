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
  const { inicioDelDia, sumarDias } = window.registro.fechas;

  const datos = {
    ajustes: { mensaje: PLANTILLA_POR_DEFECTO, horaAviso: '08:00', avisoDiario: true, pais: 'CL', abrirAlIniciar: true },
    pacientes: [],
    enviados: {},
    ignorados: [],
  };
  const enviadosDemo = {};
  let conectado = false;
  let calendario = { sesiones: [], error: null, actualizadoEn: null };
  let alCambiarEstado = () => {};
  let alMostrarPanel = () => {};

  const aviso = (mensaje) => parent.postMessage({ ...mensaje }, '*');
  const estado = () => construirEstado({
    // `empaquetada`: la aplicación real instalada, que es donde existe la opción de abrir al encender.
    ahora: new Date(), demo: !conectado, datos, enviadosDemo, calendario, empaquetada: true, diasAdelante: 7,
  });
  const cambio = () => {
    const actual = estado();
    alCambiarEstado(actual);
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
    obtenerEstado: async () => {
      const actual = estado();
      aviso({ t: 'pendientes', v: actual.pendientes });
      return actual;
    },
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
      const marca = new Date().toISOString();
      if (conectado) datos.enviados[id] = marca;
      else enviadosDemo[id] = marca;
      return cambio();
    },
    desmarcar: async (id) => {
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

    cerrarPanel: () => aviso({ t: 'cerrar' }),
    salir: () => aviso({ t: 'salir' }),
    alCambiarEstado: (callback) => { alCambiarEstado = callback; },
    alMostrarPanel: (callback) => { alMostrarPanel = callback; },
  };

  addEventListener('message', (e) => {
    if (e.source === parent && e.data?.t === 'mostrado') alMostrarPanel();
  });
})();
