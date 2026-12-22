'use strict';

(() => {
  const api = window.api;
  const boton = document.getElementById('burbuja');
  const UMBRAL_ARRASTRE = 4; // píxeles que hay que mover para que cuente como arrastre y no como clic

  let inicio = null;
  let arrastrando = false;

  boton.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    boton.setPointerCapture(e.pointerId);
    inicio = { x: e.screenX, y: e.screenY };
    arrastrando = false;
    api.burbuja.presion(true);
  });

  boton.addEventListener('pointermove', (e) => {
    if (!inicio) return;
    // Si el botón ya no está apretado (se soltó fuera de la ventana), no hay arrastre que seguir.
    if (e.buttons === 0) { soltar({ type: 'pointercancel' }); return; }
    const dx = e.screenX - inicio.x;
    const dy = e.screenY - inicio.y;
    if (!arrastrando && Math.hypot(dx, dy) > UMBRAL_ARRASTRE) {
      arrastrando = true;
      boton.classList.add('arrastrando');
      api.burbuja.arrastrarInicio();
    }
    if (arrastrando) api.burbuja.arrastrarMover(dx, dy);
  });

  function soltar(e) {
    if (!inicio) return;
    api.burbuja.presion(false);
    const fueArrastre = arrastrando;
    inicio = null;
    arrastrando = false;
    boton.classList.remove('arrastrando');
    if (fueArrastre) api.burbuja.arrastrarFin();
    else if (e.type === 'pointerup') api.burbuja.click();
  }
  boton.addEventListener('pointerup', soltar);
  boton.addEventListener('pointercancel', soltar);

  boton.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    api.burbuja.menu();
  });

  api.burbuja.alCambiarCercania((cerca) => boton.classList.toggle('cerca', cerca));
  api.burbuja.alCambiarPendientes((hay) => boton.classList.toggle('con-pendientes', hay));
})();
