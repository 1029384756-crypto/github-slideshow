'use strict';

// Hace de "sistema operativo" de la vista previa: coloca la burbuja y el panel sobre
// el escritorio, los arrastra, aclara la burbuja cuando el mouse se acerca y muestra
// qué abriría WhatsApp. Es la misma lógica que main.js usa con ventanas de verdad.
(() => {
  const escritorio = document.getElementById('escritorio');
  const marcoBurbuja = document.getElementById('marco-burbuja');
  const marcoPanel = document.getElementById('marco-panel');
  const zonaAviso = document.getElementById('aviso');

  const TAMANO_BURBUJA = 56;
  const PANEL_ANCHO = 380;
  const PANEL_ALTO = 560;
  const RADIO_TRANSPARENCIA = 140;
  const ESPERA_SOLIDA_MS = 400;

  let pos = { x: 0, y: 120 };
  let arrastre = null;
  let panelAbierto = false;
  let cerca = false;
  let temporizadorSolido = null;
  let temporizadorAviso = null;

  const limitar = (valor, minimo, maximo) => Math.min(Math.max(valor, minimo), Math.max(minimo, maximo));
  const area = () => ({ ancho: escritorio.clientWidth, alto: escritorio.clientHeight });
  const aBurbuja = (mensaje) => marcoBurbuja.contentWindow.postMessage(mensaje, '*');
  const aPanel = (mensaje) => marcoPanel.contentWindow.postMessage(mensaje, '*');

  function ajustarBurbuja() {
    const a = area();
    pos.x = limitar(pos.x, 0, a.ancho - TAMANO_BURBUJA);
    pos.y = limitar(pos.y, 0, a.alto - TAMANO_BURBUJA);
    marcoBurbuja.style.left = `${pos.x}px`;
    marcoBurbuja.style.top = `${pos.y}px`;
  }

  // Igual que posicionDelPanel() de main.js: debajo si cabe, si no arriba, si no al costado.
  function colocarPanel() {
    const a = area();
    const ancho = PANEL_ANCHO;
    const alto = PANEL_ALTO;
    const hueco = 8;
    const enLaDerecha = pos.x + TAMANO_BURBUJA / 2 > a.ancho / 2;
    const xAlineada = enLaDerecha ? pos.x + TAMANO_BURBUJA - ancho : pos.x;
    let x;
    let y;
    if (pos.y + TAMANO_BURBUJA + hueco + alto <= a.alto) {
      x = xAlineada;
      y = pos.y + TAMANO_BURBUJA + hueco;
    } else if (pos.y - hueco - alto >= 0) {
      x = xAlineada;
      y = pos.y - hueco - alto;
    } else {
      x = enLaDerecha ? pos.x - hueco - ancho : pos.x + TAMANO_BURBUJA + hueco;
      y = pos.y;
    }
    x = limitar(x, 0, a.ancho - ancho);
    y = limitar(y, 0, a.alto - alto);
    marcoPanel.style.left = `${x}px`;
    marcoPanel.style.top = `${y}px`;
  }

  function fijarCerca(valor) {
    if (valor === cerca) return;
    cerca = valor;
    aBurbuja({ t: 'cerca', v: valor });
  }

  function abrirPanel() {
    colocarPanel();
    marcoPanel.hidden = false;
    panelAbierto = true;
    fijarCerca(false);
    aPanel({ t: 'mostrado' });
  }

  function cerrarPanel() {
    marcoPanel.hidden = true;
    panelAbierto = false;
  }

  // ───────── Aviso de lo que haría la aplicación real ─────────

  function mostrarAviso(titulo, partes, nota) {
    zonaAviso.replaceChildren();
    const tarjeta = document.createElement('div');
    tarjeta.className = 'aviso__tarjeta';
    const encabezado = document.createElement('h3');
    encabezado.textContent = titulo;
    tarjeta.append(encabezado);
    for (const { texto, clase } of partes) {
      const p = document.createElement('p');
      p.textContent = texto;
      if (clase) p.className = clase;
      tarjeta.append(p);
    }
    if (nota) {
      const small = document.createElement('small');
      small.textContent = nota;
      tarjeta.append(small);
    }
    const cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.className = 'aviso__cerrar';
    cerrar.textContent = 'Entendido';
    cerrar.addEventListener('click', () => zonaAviso.replaceChildren());
    tarjeta.append(cerrar);
    zonaAviso.append(tarjeta);
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => zonaAviso.replaceChildren(), 14000);
  }

  // ───────── Mensajes de la burbuja y del panel ─────────

  // La burbuja se pone verde mientras haya recordatorios por enviar. Se recuerda el último valor
  // por si la burbuja termina de cargar después del panel.
  let hayPendientes = null;
  function pendientesABurbuja(valor) {
    hayPendientes = valor;
    aBurbuja({ t: 'pendientes', v: valor });
  }

  function desdeBurbuja(m) {
    switch (m.t) {
      case 'listo':
        if (hayPendientes !== null) pendientesABurbuja(hayPendientes);
        break;
      case 'click':
        if (panelAbierto) cerrarPanel();
        else abrirPanel();
        break;
      case 'arrastrar-inicio':
        arrastre = { x: pos.x, y: pos.y };
        cerrarPanel();
        fijarCerca(false);
        break;
      case 'arrastrar-mover':
        if (!arrastre) break;
        pos.x = arrastre.x + m.dx;
        pos.y = arrastre.y + m.dy;
        ajustarBurbuja();
        break;
      case 'arrastrar-fin':
        arrastre = null;
        break;
      case 'menu':
        mostrarAviso('Clic derecho en la burbuja', [
          { texto: 'En la aplicación real se abre un menú con: Abrir recordatorios · Actualizar calendario · Abrir al encender el computador · Cerrar la burbuja.' },
        ]);
        break;
      default:
    }
  }

  function desdePanel(m) {
    switch (m.t) {
      case 'pendientes':
        pendientesABurbuja(m.v);
        break;
      case 'cerrar':
        cerrarPanel();
        break;
      case 'salir':
        mostrarAviso('Cerrar la burbuja', [
          { texto: 'En la aplicación real esto cierra el programa. Aquí no hace nada para que puedas seguir probando.' },
        ]);
        break;
      case 'whatsapp':
        mostrarAviso(
          'En la aplicación real se abriría WhatsApp',
          [
            { texto: m.telefono ? `Chat con ${m.nombre} · ${m.telefono}` : `Para ${m.nombre} (en la demostración WhatsApp te deja elegir el contacto)` },
            { texto: `«${m.texto}»`, clase: 'aviso__texto' },
          ],
          'El mensaje queda escrito, pero lo envías tú apretando enviar en WhatsApp. La aplicación nunca envía nada sola.',
        );
        break;
      case 'info':
        mostrarAviso(m.titulo, [{ texto: m.texto }]);
        break;
      default:
    }
  }

  addEventListener('message', (e) => {
    if (!e.data || typeof e.data !== 'object') return;
    if (e.source === marcoBurbuja.contentWindow) desdeBurbuja(e.data);
    else if (e.source === marcoPanel.contentWindow) desdePanel(e.data);
  });

  // ───────── La burbuja se aclara cuando el mouse pasa cerca ─────────

  escritorio.addEventListener('mousemove', (e) => {
    if (arrastre || panelAbierto) return;
    const r = marcoBurbuja.getBoundingClientRect();
    const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
    const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
    fijarCerca(Math.hypot(dx, dy) < RADIO_TRANSPARENCIA);
  });
  escritorio.addEventListener('mouseleave', () => fijarCerca(false));

  marcoBurbuja.addEventListener('mouseenter', () => {
    if (arrastre || panelAbierto) return;
    fijarCerca(true);
    clearTimeout(temporizadorSolido);
    temporizadorSolido = setTimeout(() => fijarCerca(false), ESPERA_SOLIDA_MS);
  });
  marcoBurbuja.addEventListener('mouseleave', () => clearTimeout(temporizadorSolido));

  // ───────── Un clic fuera del panel (y fuera de la burbuja) lo oculta ─────────
  // Los clics dentro del panel o de la burbuja no llegan a esta página. El aviso de WhatsApp no cuenta como
  // «afuera»: en la aplicación real, el panel espera la respuesta cuando ella misma abre WhatsApp.

  document.addEventListener('pointerdown', (e) => {
    if (!panelAbierto || zonaAviso.contains(e.target)) return;
    cerrarPanel();
  });

  // ───────── Inicio ─────────

  document.getElementById('reiniciar').addEventListener('click', () => location.reload());
  addEventListener('resize', () => {
    ajustarBurbuja();
    if (panelAbierto) colocarPanel();
  });

  pos = { x: Math.max(0, area().ancho - TAMANO_BURBUJA - 28), y: 120 };
  ajustarBurbuja();

})();
