'use strict';

// En la aplicación real, la burbuja le habla al programa por `window.api` (preload.js).
// Aquí le habla a la página que la contiene, por mensajes.
(() => {
  const avisar = (mensaje) => parent.postMessage({ ...mensaje }, '*');
  let alCambiarCercania = () => {};

  window.api = {
    burbuja: {
      click: () => avisar({ t: 'click' }),
      arrastrarInicio: () => avisar({ t: 'arrastrar-inicio' }),
      arrastrarMover: (dx, dy) => avisar({ t: 'arrastrar-mover', dx, dy }),
      arrastrarFin: () => avisar({ t: 'arrastrar-fin' }),
      menu: () => avisar({ t: 'menu' }),
      alCambiarCercania: (callback) => { alCambiarCercania = callback; },
    },
  };

  addEventListener('message', (e) => {
    if (e.source !== parent || !e.data) return;
    if (e.data.t === 'cerca') alCambiarCercania(e.data.v);
  });
  avisar({ t: 'listo' });
})();
