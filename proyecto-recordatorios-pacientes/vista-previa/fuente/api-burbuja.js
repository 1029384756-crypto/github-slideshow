'use strict';

// En la aplicación real, la burbuja le habla al programa por `window.api` (preload.js).
// Aquí le habla a la página que la contiene, por mensajes.
(() => {
  const avisar = (mensaje) => parent.postMessage({ ...mensaje }, '*');
  let alCambiarCercania = () => {};
  let alCambiarPendientes = () => {};

  window.api = {
    burbuja: {
      click: () => avisar({ t: 'click' }),
      presion: () => {}, // en la página no hay nada que atravesar
      arrastrarInicio: () => avisar({ t: 'arrastrar-inicio' }),
      arrastrarMover: (dx, dy) => avisar({ t: 'arrastrar-mover', dx, dy }),
      arrastrarFin: () => avisar({ t: 'arrastrar-fin' }),
      menu: () => avisar({ t: 'menu' }),
      alCambiarCercania: (callback) => { alCambiarCercania = callback; },
      alCambiarPendientes: (callback) => { alCambiarPendientes = callback; },
    },
  };

  addEventListener('message', (e) => {
    if (e.source !== parent || !e.data) return;
    if (e.data.t === 'cerca') alCambiarCercania(e.data.v);
    if (e.data.t === 'pendientes') alCambiarPendientes(e.data.v);
  });
  avisar({ t: 'listo' });
})();
