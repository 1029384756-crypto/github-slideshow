'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Lo único que las ventanas pueden pedirle al programa. Nada más queda expuesto.
contextBridge.exposeInMainWorld('api', {
  obtenerEstado: () => ipcRenderer.invoke('estado:obtener'),
  actualizar: () => ipcRenderer.invoke('estado:actualizar'),
  enviar: (id) => ipcRenderer.invoke('recordatorio:enviar', id),
  desmarcar: (id) => ipcRenderer.invoke('recordatorio:desmarcar', id),
  validarTelefono: (texto) => ipcRenderer.invoke('telefono:validar', texto),
  guardarPaciente: (datos) => ipcRenderer.invoke('paciente:guardar', datos),
  borrarPaciente: (id) => ipcRenderer.invoke('paciente:borrar', id),
  ignorarEvento: (titulo) => ipcRenderer.invoke('evento:ignorar', titulo),
  vistaPreviaMensaje: (plantilla) => ipcRenderer.invoke('mensaje:vistaPrevia', plantilla),
  guardarAjustes: (ajustes) => ipcRenderer.invoke('ajustes:guardar', ajustes),
  cerrarPanel: () => ipcRenderer.send('panel:cerrar'),
  salir: () => ipcRenderer.send('app:salir'),
  alCambiarEstado: (callback) => ipcRenderer.on('estado:cambio', (_e, estado) => callback(estado)),
  alMostrarPanel: (callback) => ipcRenderer.on('panel:mostrado', () => callback()),

  burbuja: {
    click: () => ipcRenderer.send('burbuja:click'),
    arrastrarInicio: () => ipcRenderer.send('burbuja:arrastrar-inicio'),
    arrastrarMover: (dx, dy) => ipcRenderer.send('burbuja:arrastrar-mover', dx, dy),
    arrastrarFin: () => ipcRenderer.send('burbuja:arrastrar-fin'),
    menu: () => ipcRenderer.send('burbuja:menu'),
    alCambiarCercania: (callback) => ipcRenderer.on('burbuja:cerca', (_e, cerca) => callback(cerca)),
    alCambiarPendientes: (callback) => ipcRenderer.on('burbuja:pendientes', (_e, n) => callback(n)),
  },
});
