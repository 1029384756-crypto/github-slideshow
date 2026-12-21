'use strict';

(() => {
  const api = window.api;
  const raiz = document.getElementById('raiz');

  let estado = null;
  let vista = { nombre: 'principal' };
  let ultimaVista = null;

  // ───────────── Ayudas para armar la pantalla ─────────────
  // Todo se arma con textContent / nodos de texto: lo que venga del calendario
  // (nombres, títulos) nunca se interpreta como HTML.

  function h(etiqueta, props = {}, ...hijos) {
    const el = document.createElement(etiqueta);
    for (const [clave, valor] of Object.entries(props)) {
      if (valor === null || valor === undefined || valor === false) continue;
      if (clave === 'class') el.className = valor;
      else if (clave.startsWith('on')) el.addEventListener(clave.slice(2), valor);
      else if (clave in el) el[clave] = valor;
      else el.setAttribute(clave, valor === true ? '' : valor);
    }
    for (const hijo of hijos.flat(Infinity)) {
      if (hijo === null || hijo === undefined || hijo === false) continue;
      el.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
    }
    return el;
  }

  const horaLocal = (iso) => {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  function ir(nombre, extra = {}) {
    vista = { nombre, ...extra };
    pintar();
  }

  // Ejecuta una acción deshabilitando el botón para que no se envíe dos veces.
  async function accion(boton, trabajo) {
    boton.disabled = true;
    try {
      const nuevo = await trabajo();
      if (nuevo) estado = nuevo;
    } finally {
      pintar();
    }
  }

  function ventana(etiqueta, cabecera, cuerpo, pie) {
    return h('div', { class: 'ventana', role: 'dialog', 'aria-label': etiqueta }, cabecera, cuerpo, pie);
  }

  const botonCerrar = () =>
    h('button', { class: 'texto cerrar', type: 'button', 'aria-label': 'Cerrar', onclick: () => api.cerrarPanel() }, '×');

  function cabeceraSecundaria(titulo, volverA = 'principal') {
    return h(
      'header', { class: 'cabecera' },
      h('div', { class: 'cabecera__texto' },
        h('h1', {}, titulo),
        h('p', { class: 'cabecera__sub' },
          h('button', { class: 'enlace', type: 'button', onclick: () => ir(volverA) }, '← Volver'))),
      h('div', { class: 'cabecera__acciones' }, botonCerrar()),
    );
  }

  // ───────────── Pantalla principal ─────────────

  function tarjeta(item) {
    const enviado = Boolean(item.enviadoEn);
    const acciones = h('div', { class: 'tarjeta__acciones' });

    if (item.estado === 'listo') {
      if (!enviado) {
        const boton = h('button', { class: 'primario', type: 'button' }, 'Enviar mensaje');
        boton.addEventListener('click', () => accion(boton, () => api.enviar(item.id)));
        acciones.append(boton);
      } else {
        const reenviar = h('button', { class: 'secundario', type: 'button' }, 'Reenviar');
        reenviar.addEventListener('click', () => accion(reenviar, () => api.enviar(item.id)));
        const deshacer = h('button', { class: 'texto', type: 'button' }, 'Deshacer');
        deshacer.addEventListener('click', () => accion(deshacer, () => api.desmarcar(item.id)));
        acciones.append(
          h('span', { class: 'enviado' }, `✓ Enviado ${horaLocal(item.enviadoEn)}`), reenviar, deshacer,
        );
      }
    } else if (estado.demo) {
      acciones.append(h('span', { class: 'tarjeta__aviso' }, 'En el modo demostración no se agregan pacientes.'));
    } else {
      acciones.append(
        h('button', {
          class: 'secundario', type: 'button',
          onclick: () => ir('formulario', {
            paciente: { nombre: item.titulo, alias: item.titulo, telefono: '' }, volverA: 'principal',
          }),
        }, 'Es un paciente'),
        h('button', {
          class: 'texto', type: 'button',
          onclick: (e) => accion(e.currentTarget, () => api.ignorarEvento(item.titulo)),
        }, 'No es un paciente'),
      );
    }

    return h(
      'li', { class: `tarjeta${item.estado === 'sin_paciente' ? ' tarjeta--sin' : ''}` },
      h('div', { class: 'tarjeta__hora' }, item.hora),
      h('div', {},
        h('div', { class: 'tarjeta__nombre' }, item.paciente ? item.paciente.nombre : item.titulo),
        item.estado === 'listo'
          ? h('p', { class: 'tarjeta__mensaje' }, `«${item.mensaje}»`)
          : h('p', { class: 'tarjeta__aviso' }, 'Este evento no coincide con ningún paciente.'),
        acciones),
    );
  }

  function grupo(titulo, items, textoVacio, esManana = false) {
    return h(
      'section', { class: `grupo${esManana ? ' grupo--manana' : ''}` },
      h('h2', { class: 'grupo__titulo' }, titulo),
      items.length ? h('ul', { class: 'lista' }, items.map(tarjeta)) : h('p', { class: 'vacio' }, textoVacio),
    );
  }

  function vistaPrincipal() {
    const manana = estado.dias.find((d) => d.esManana);
    const cuerpo = h('div', { class: 'cuerpo' });

    if (estado.demo) {
      cuerpo.append(h('p', { class: 'aviso' },
        h('strong', {}, 'Modo demostración. '),
        'Estas sesiones y pacientes son de ejemplo y el botón no le escribe a nadie. ',
        h('button', { class: 'enlace', type: 'button', onclick: () => ir('ajustes') }, 'Conectar mi calendario')));
    }
    if (estado.error) cuerpo.append(h('p', { class: 'aviso aviso--error', role: 'alert' }, estado.error));

    cuerpo.append(grupo(estado.mananaEtiqueta, manana ? manana.items : [], 'Mañana no tienes sesiones.', true));
    for (const dia of estado.dias.filter((d) => !d.esManana)) cuerpo.append(grupo(dia.etiqueta, dia.items, ''));
    if (!estado.dias.length) cuerpo.append(h('p', { class: 'vacio' }, 'Tampoco hay sesiones en los próximos días.'));

    const actualizar = h('button', { class: 'texto', type: 'button' }, 'Actualizar');
    actualizar.addEventListener('click', () => accion(actualizar, () => api.actualizar()));

    return ventana(
      'Recordatorios',
      h('header', { class: 'cabecera' },
        h('div', { class: 'cabecera__texto' },
          h('h1', {}, 'Recordatorios'),
          h('p', { class: 'cabecera__sub' }, estado.hoyEtiqueta)),
        h('div', { class: 'cabecera__acciones' },
          h('button', { class: 'texto', type: 'button', onclick: () => ir('ajustes') }, 'Ajustes'),
          botonCerrar())),
      cuerpo,
      h('footer', { class: 'pie' },
        h('button', { class: 'secundario', type: 'button', onclick: () => ir('pacientes') },
          `Pacientes (${estado.pacientes.length})`),
        h('span', { class: 'pie__espacio' }),
        estado.demo ? null : h('span', { class: 'pie__estado' },
          estado.actualizadoEn ? `Actualizado ${horaLocal(estado.actualizadoEn)}` : 'Sin actualizar'),
        estado.demo ? null : actualizar),
    );
  }

  // ───────────── Pacientes ─────────────

  function vistaPacientes() {
    const cuerpo = h('div', { class: 'cuerpo' });
    if (estado.demo) {
      cuerpo.append(h('p', { class: 'aviso' }, 'Modo demostración: estos pacientes son de ejemplo y no se pueden editar.'));
    }
    if (!estado.pacientes.length) {
      cuerpo.append(h('p', { class: 'vacio' },
        'Todavía no hay pacientes. Se agregan desde una sesión del calendario («Es un paciente») o con el botón de abajo.'));
    }
    const ordenados = [...estado.pacientes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    for (const p of ordenados) {
      cuerpo.append(h('div', { class: 'fila' },
        h('div', { class: 'fila__texto' },
          h('div', { class: 'fila__nombre' }, p.nombre),
          h('div', { class: 'fila__detalle' }, `+${p.telefono}`)),
        estado.demo ? null : h('button', {
          class: 'secundario', type: 'button',
          onclick: () => ir('formulario', {
            paciente: { id: p.id, nombre: p.nombre, telefono: `+${p.telefono}`, alias: p.alias.join(', ') },
            volverA: 'pacientes',
          }),
        }, 'Editar')));
    }
    return ventana(
      'Pacientes',
      cabeceraSecundaria('Pacientes'),
      cuerpo,
      h('footer', { class: 'pie' },
        estado.demo ? null : h('button', {
          class: 'primario', type: 'button',
          onclick: () => ir('formulario', { paciente: { nombre: '', alias: '', telefono: '' }, volverA: 'pacientes' }),
        }, 'Agregar paciente')),
    );
  }

  function vistaFormulario() {
    const p = vista.paciente;
    const volverA = vista.volverA ?? 'pacientes';
    const editando = Boolean(p.id);

    const nombre = h('input', { id: 'f-nombre', type: 'text', value: p.nombre, autocomplete: 'off', required: true });
    const telefono = h('input', {
      id: 'f-telefono', type: 'text', value: p.telefono, autocomplete: 'off', inputMode: 'tel', placeholder: '+56 9 1234 5678',
    });
    const alias = h('input', { id: 'f-alias', type: 'text', value: p.alias, autocomplete: 'off' });
    const pistaTelefono = h('p', { class: 'pista', 'aria-live': 'polite' });
    const errorGeneral = h('p', { class: 'error-campo', role: 'alert' });
    const guardar = h('button', { class: 'primario', type: 'submit' }, 'Guardar');

    async function revisarTelefono(mostrarError) {
      if (!telefono.value.trim()) {
        pistaTelefono.textContent = '';
        pistaTelefono.className = 'pista';
        return;
      }
      const r = await api.validarTelefono(telefono.value);
      if (r.ok) {
        pistaTelefono.textContent = `Se guardará como ${r.formato}`;
        pistaTelefono.className = 'pista pista--ok';
      } else {
        pistaTelefono.textContent = mostrarError ? r.error : '';
        pistaTelefono.className = mostrarError ? 'error-campo' : 'pista';
      }
    }
    telefono.addEventListener('input', () => revisarTelefono(false));
    telefono.addEventListener('blur', () => revisarTelefono(true));
    if (p.telefono) revisarTelefono(false);

    const formulario = h(
      'form', { class: 'formulario', novalidate: true },
      h('div', { class: 'campo' }, h('label', { htmlFor: 'f-nombre' }, 'Nombre del paciente'), nombre),
      h('div', { class: 'campo' },
        h('label', { htmlFor: 'f-telefono' }, 'WhatsApp'), telefono,
        h('p', { class: 'pista' }, 'Con el código de país, por ejemplo +56 9 1234 5678.'),
        pistaTelefono),
      h('div', { class: 'campo' },
        h('label', { htmlFor: 'f-alias' }, 'Cómo aparece en tu calendario (opcional)'), alias,
        h('p', { class: 'pista' },
          'Si en el calendario lo escribes distinto al nombre, por ejemplo solo «Pepito», anótalo aquí. Puedes poner varios separados por coma.')),
      errorGeneral,
      h('div', { class: 'acciones-formulario' },
        guardar,
        h('button', { class: 'secundario', type: 'button', onclick: () => ir(volverA) }, 'Cancelar'),
        editando ? botonEliminar(p, volverA) : null),
    );

    formulario.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorGeneral.textContent = '';
      guardar.disabled = true;
      const r = await api.guardarPaciente({
        id: p.id, nombre: nombre.value, telefono: telefono.value, alias: alias.value,
      });
      if (!r.ok) {
        // Cada error se muestra una sola vez, junto al campo que corresponde.
        if (r.campo === 'telefono') {
          pistaTelefono.textContent = r.error;
          pistaTelefono.className = 'error-campo';
          telefono.focus();
        } else {
          errorGeneral.textContent = r.error;
          if (r.campo === 'nombre') nombre.focus();
        }
        guardar.disabled = false;
        return;
      }
      estado = r.estado;
      ir(volverA);
    });

    setTimeout(() => (p.nombre ? telefono : nombre).focus(), 0);
    return ventana(
      editando ? 'Editar paciente' : 'Agregar paciente',
      cabeceraSecundaria(editando ? 'Editar paciente' : 'Agregar paciente', volverA),
      h('div', { class: 'cuerpo' }, formulario),
    );
  }

  // Eliminar pide una segunda confirmación dentro del mismo botón.
  function botonEliminar(p, volverA) {
    const boton = h('button', { class: 'secundario peligro', type: 'button' }, 'Eliminar');
    let confirmando = false;
    boton.addEventListener('click', async () => {
      if (!confirmando) {
        confirmando = true;
        boton.textContent = '¿Seguro? Eliminar';
        return;
      }
      boton.disabled = true;
      estado = await api.borrarPaciente(p.id);
      ir(volverA);
    });
    return boton;
  }

  // ───────────── Ajustes ─────────────

  function vistaAjustes() {
    const a = estado.ajustes;
    const direccion = h('input', {
      id: 'a-url', type: 'password', autocomplete: 'off', spellcheck: false,
      placeholder: a.calendarioConectado ? 'Ya hay un calendario conectado' : 'https://calendar.google.com/calendar/ical/…/basic.ics',
    });
    const mensaje = h('textarea', { id: 'a-mensaje', rows: 3 });
    mensaje.value = a.mensaje;
    const vistaPrevia = h('p', { class: 'vista-previa', 'aria-live': 'polite' });
    const hora = h('input', { id: 'a-hora', type: 'time', value: a.horaAviso });
    const pais = h('input', { id: 'a-pais', type: 'text', value: a.codigoPais, inputMode: 'numeric', placeholder: '56', size: 4 });
    const iniciar = h('input', { id: 'a-iniciar', type: 'checkbox', checked: a.abrirAlIniciar });
    const error = h('p', { class: 'error-campo', role: 'alert' });
    const guardar = h('button', { class: 'primario', type: 'submit' }, 'Guardar');

    let ultimaPrevia = 0;
    async function actualizarPrevia() {
      const turno = ++ultimaPrevia;
      const texto = await api.vistaPreviaMensaje(mensaje.value);
      if (turno === ultimaPrevia) vistaPrevia.textContent = `Así se verá: «${texto}»`;
    }
    mensaje.addEventListener('input', actualizarPrevia);
    actualizarPrevia();

    const formulario = h(
      'form', { class: 'formulario', novalidate: true },
      h('div', { class: 'campo' },
        h('label', { htmlFor: 'a-url' }, 'Calendario de tus sesiones'), direccion,
        h('p', { class: 'pista' },
          a.calendarioConectado
            ? 'Pega otra dirección solo si quieres cambiar de calendario.'
            : 'Pega la «dirección secreta en formato iCal» de tu Google Calendar.'),
        h('details', {},
          h('summary', {}, '¿Dónde encuentro esa dirección?'),
          h('ol', {},
            h('li', {}, 'Abre Google Calendar en el computador.'),
            h('li', {}, 'Rueda de arriba a la derecha → Configuración.'),
            h('li', {}, 'A la izquierda, elige el calendario donde anotas tus sesiones.'),
            h('li', {}, 'Baja hasta «Integrar el calendario».'),
            h('li', {}, 'Copia la «Dirección secreta en formato iCal» y pégala aquí.')))),
      h('div', { class: 'campo' },
        h('label', { htmlFor: 'a-mensaje' }, 'Mensaje de recordatorio'), mensaje,
        h('p', { class: 'pista' }, 'Puedes usar {nombre}, {cuando} (de mañana, del lunes…), {hora} y {nombre_completo}.'),
        vistaPrevia),
      h('div', { class: 'campo' },
        h('label', { htmlFor: 'a-hora' }, 'Avisarme cada día a partir de las'), hora,
        h('p', { class: 'pista' }, 'Si hay mensajes por enviar para mañana, se abre el panel a esa hora.')),
      h('div', { class: 'campo' },
        h('label', { htmlFor: 'a-pais' }, 'Código de país por defecto'), pais,
        h('p', { class: 'pista' }, 'Completa los números que escribas sin «+». Chile 56 · España 34 · México 52 · Argentina 54.')),
      h('label', { class: 'casilla', htmlFor: 'a-iniciar' }, iniciar, 'Abrir la burbuja al encender el computador'),
      error,
      h('div', { class: 'acciones-formulario' },
        guardar,
        h('button', { class: 'secundario', type: 'button', onclick: () => ir('principal') }, 'Cancelar')),
      h('hr'),
      h('button', { class: 'secundario peligro', type: 'button', onclick: () => api.salir() }, 'Cerrar la burbuja y salir'),
    );

    formulario.addEventListener('submit', async (e) => {
      e.preventDefault();
      error.textContent = '';
      guardar.disabled = true;
      guardar.textContent = 'Guardando…';
      const r = await api.guardarAjustes({
        calendarioUrl: direccion.value, mensaje: mensaje.value, horaAviso: hora.value,
        codigoPais: pais.value, abrirAlIniciar: iniciar.checked,
      });
      if (!r.ok) {
        error.textContent = r.error;
        guardar.disabled = false;
        guardar.textContent = 'Guardar';
        return;
      }
      estado = r.estado;
      ir('principal');
    });

    return ventana('Ajustes', cabeceraSecundaria('Ajustes'), h('div', { class: 'cuerpo' }, formulario));
  }

  // ───────────── Dibujar ─────────────

  function pintar() {
    if (!estado) return;
    const nodo = {
      pacientes: vistaPacientes, formulario: vistaFormulario, ajustes: vistaAjustes,
    }[vista.nombre]?.() ?? vistaPrincipal();

    const cuerpoAnterior = raiz.querySelector('.cuerpo');
    const desplazamiento = ultimaVista === vista.nombre && cuerpoAnterior ? cuerpoAnterior.scrollTop : 0;
    raiz.replaceChildren(nodo);
    const cuerpoNuevo = raiz.querySelector('.cuerpo');
    if (cuerpoNuevo) cuerpoNuevo.scrollTop = desplazamiento;
    ultimaVista = vista.nombre;
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') api.cerrarPanel();
  });

  api.alCambiarEstado((nuevo) => {
    estado = nuevo;
    // Con un formulario abierto no se redibuja, para no borrar lo que se está escribiendo.
    if (vista.nombre === 'principal' || vista.nombre === 'pacientes') pintar();
  });
  api.alMostrarPanel(() => {
    vista = { nombre: 'principal' };
    pintar();
  });
  api.obtenerEstado().then((inicial) => {
    estado = inicial;
    pintar();
  });
})();
