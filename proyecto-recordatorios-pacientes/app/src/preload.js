'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Lo único que las ventanas pueden pedirle al programa. Nada más queda expuesto.
contextBridge.exposeInMainWorld('api', {
  obtenerEstado: () => ipcRenderer.invoke('estado:obtener'),
  actualizar: () => ipcRenderer.invoke('estado:actualizar'),
  enviar: (id) => ipcRenderer.invoke('recordatorio:enviar', id),
  confirmarEnvio: (id) => ipcRenderer.invoke('recordatorio:confirmar', id),
  cancelarEnvio: (id) => ipcRenderer.invoke('recordatorio:cancelar', id),
  desmarcar: (id) => ipcRenderer.invoke('recordatorio:desmarcar', id),
  validarTelefono: (texto, pais) => ipcRenderer.invoke('telefono:validar', texto, pais),
  guardarPaciente: (datos) => ipcRenderer.invoke('paciente:guardar', datos),
  borrarPaciente: (id) => ipcRenderer.invoke('paciente:borrar', id),
  ignorarEvento: (titulo) => ipcRenderer.invoke('evento:ignorar', titulo),
  vistaPreviaMensaje: (plantilla) => ipcRenderer.invoke('mensaje:vistaPrevia', plantilla),
  guardarAjustes: (ajustes) => ipcRenderer.invoke('ajustes:guardar', ajustes),
  // Para Bruno: notas de mejoras, historial con copias diarias y exportación.
  agregarMejora: (texto) => ipcRenderer.invoke('mejoras:agregar', texto),
  guardarNumeroBruno: (texto, pais) => ipcRenderer.invoke('bruno:guardar-numero', texto, pais),
  borrarMejora: (id) => ipcRenderer.invoke('mejoras:borrar', id),
  enviarMejorasPorWhatsApp: () => ipcRenderer.invoke('mejoras:whatsapp'),
  marcarMejorasEnviadas: (ids) => ipcRenderer.invoke('mejoras:marcar-enviadas', ids),
  listarCopias: () => ipcRenderer.invoke('historial:listar'),
  copiarAhora: () => ipcRenderer.invoke('historial:copiar-ahora'),
  restaurarCopia: (id) => ipcRenderer.invoke('historial:restaurar', id),
  exportarAplicacion: (conDatos) => ipcRenderer.invoke('exportar:guardar', Boolean(conDatos)),
  mostrarExportacion: () => ipcRenderer.invoke('exportar:mostrar'),
  exportacionPorWhatsApp: (conDatos) => ipcRenderer.invoke('exportar:whatsapp', Boolean(conDatos)),
  cerrarPanel: () => ipcRenderer.send('panel:cerrar'),
  salir: () => ipcRenderer.send('app:salir'),
  alCambiarEstado: (callback) => ipcRenderer.on('estado:cambio', (_e, estado) => callback(estado)),
  alMostrarPanel: (callback) => ipcRenderer.on('panel:mostrado', () => callback()),

  burbuja: {
    click: () => ipcRenderer.send('burbuja:click'),
    presion: (apretada) => ipcRenderer.send('burbuja:presion', Boolean(apretada)),
    arrastrarInicio: () => ipcRenderer.send('burbuja:arrastrar-inicio'),
    arrastrarMover: (dx, dy) => ipcRenderer.send('burbuja:arrastrar-mover', dx, dy),
    arrastrarFin: () => ipcRenderer.send('burbuja:arrastrar-fin'),
    menu: () => ipcRenderer.send('burbuja:menu'),
    alCambiarCercania: (callback) => ipcRenderer.on('burbuja:cerca', (_e, cerca) => callback(cerca)),
    alCambiarPendientes: (callback) => ipcRenderer.on('burbuja:pendientes', (_e, hay) => callback(Boolean(hay))),
  },
});
