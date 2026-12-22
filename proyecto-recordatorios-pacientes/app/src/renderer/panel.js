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

  const dosDigitos = (n) => String(n).padStart(2, '0');
  const fechaCorta = (iso) => {
    const d = new Date(iso);
    return `${dosDigitos(d.getDate())}/${dosDigitos(d.getMonth() + 1)}/${d.getFullYear()}`;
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

  // Abre el formulario para corregir a un paciente (desde la lista o desde su tarjeta).
  function editarPaciente(p, volverA) {
    ir('formulario', {
      // Con país conocido se muestra el número sin el código; si no, completo con «+».
      paciente: {
        id: p.id, nombre: p.nombre, alias: p.alias.join(', '),
        pais: p.pais, telefono: p.pais ? p.nacional : `+${p.telefono}`,
      },
      volverA,
    });
  }

  // ───────────── Pantalla principal ─────────────

  function tarjeta(item) {
    const enviado = Boolean(item.enviadoEn);
    const acciones = h('div', { class: 'tarjeta__acciones' });

    if (item.estado === 'listo') {
      if (item.abiertoEn) {
        // WhatsApp se abrió con el mensaje, pero la aplicación no puede saber si se apretó «enviar».
        const si = h('button', { class: 'primario', type: 'button' }, 'Sí, lo envié');
        si.addEventListener('click', () => accion(si, () => api.confirmarEnvio(item.id)));
        const no = h('button', { class: 'texto', type: 'button' }, 'No, todavía no');
        no.addEventListener('click', () => accion(no, () => api.cancelarEnvio(item.id)));
        // Si WhatsApp no encontró el chat, normalmente el número está mal: se corrige desde aquí.
        const corregir = h('button', { class: 'texto', type: 'button' }, 'Corregir el número');
        corregir.addEventListener('click', async () => {
          corregir.disabled = true;
          estado = await api.cancelarEnvio(item.id);
          const completo = estado.pacientes.find((x) => x.id === item.paciente.id);
          if (completo) editarPaciente(completo, 'principal');
          else pintar();
        });
        acciones.append(h('span', { class: 'pregunta', role: 'status' }, '¿Lo enviaste por WhatsApp?'), si, no,
          estado.demo ? null : corregir);
      } else if (!enviado) {
        const boton = h('button', { class: 'primario', type: 'button' }, 'Enviar mensaje');
        boton.addEventListener('click', () => accion(boton, () => api.enviar(item.id)));
        acciones.append(boton);
        const completo = estado.pacientes.find((x) => x.id === item.paciente.id);
        if (!estado.demo && completo) {
          acciones.append(h('button', {
            class: 'texto', type: 'button', onclick: () => editarPaciente(completo, 'principal'),
          }, 'Editar paciente'));
        }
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
            paciente: { nombre: item.titulo, alias: item.titulo, telefono: '', pais: estado.ajustes.pais }, volverA: 'principal',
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

  // Los ya enviados no se ven, salvo que se pida con «Ver enviados» (para reenviar o deshacer un envío).
  let verEnviados = false;

  function vistaPrincipal() {
    const cuerpo = h('div', { class: 'cuerpo' });

    if (estado.demo) {
      cuerpo.append(h('p', { class: 'aviso' },
        h('strong', {}, 'Modo demostración. '),
        'Estas sesiones y pacientes son de ejemplo y el botón no le escribe a nadie. ',
        h('button', { class: 'enlace', type: 'button', onclick: () => ir('ajustes') }, 'Conectar mi calendario')));
    }
    if (estado.error) cuerpo.append(h('p', { class: 'aviso aviso--error', role: 'alert' }, estado.error));

    // Solo se ve lo que falta por hacer para mañana: lo que ya se envió y se confirmó desaparece. Si no queda
    // nada, el panel dice una sola cosa (el resto de la ventana —cabecera, Pacientes, Actualizar— no cambia).
    // (Un mensaje que se está reenviando, con la pregunta «¿Lo enviaste?», sigue a la vista hasta responderla.)
    const manana = estado.dias.find((d) => d.esManana);
    const deMananaTodos = manana ? manana.items : [];
    const porHacer = deMananaTodos.filter((item) => !item.enviadoEn || item.abiertoEn);
    const enviados = deMananaTodos.filter((item) => item.enviadoEn && !item.abiertoEn);
    if (porHacer.length) cuerpo.append(grupo(estado.mananaEtiqueta, porHacer, '', true));
    else cuerpo.append(h('p', { class: 'vacio' }, 'No hay recordatorios pendientes.'));
    if (!enviados.length) verEnviados = false;
    if (enviados.length) {
      cuerpo.append(h('p', { class: 'ver-enviados' },
        h('button', {
          class: 'texto', type: 'button', 'aria-expanded': String(verEnviados),
          onclick: () => { verEnviados = !verEnviados; pintar(); },
        }, verEnviados ? 'Ocultar enviados' : `Ver enviados (${enviados.length})`)));
      if (verEnviados) cuerpo.append(grupo('Ya enviados', enviados, ''));
    }

    const actualizar = h('button', { class: 'texto', type: 'button' }, 'Actualizar');
    actualizar.addEventListener('click', () => accion(actualizar, () => api.actualizar()));

    return ventana(
      'Recordatorios',
      h('header', { class: 'cabecera' },
        h('div', { class: 'cabecera__texto' },
          h('h1', {}, 'Recordatorios'),
          h('p', { class: 'cabecera__sub' }, estado.hoyEtiqueta)),
        h('div', { class: 'cabecera__acciones' },
          h('button', { class: 'texto', type: 'button', onclick: () => ir('mejoras', { volverA: 'principal' }) }, 'Comentarios'),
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

  // Lista desplegable de países. En el formulario de un paciente se agrega «Otro país»,
  // para números que se escriben completos con «+».
  function selectorDePais({ id, conOtro }) {
    const ordenados = [...estado.paises].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return h(
      'select', { id },
      ordenados.map((x) => h('option', { value: x.codigo }, `${x.nombre} (+${x.prefijo})`)),
      conOtro ? h('option', { value: '' }, 'Otro país (escribo el número con «+»)') : null,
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
          h('div', { class: 'fila__detalle' }, `${p.paisNombre ? `${p.paisNombre} · ` : ''}+${p.telefono}`)),
        estado.demo ? null : h('button', {
          class: 'secundario', type: 'button',
          onclick: () => editarPaciente(p, 'pacientes'),
        }, 'Editar')));
    }
    return ventana(
      'Pacientes',
      cabeceraSecundaria('Pacientes'),
      cuerpo,
      h('footer', { class: 'pie' },
        estado.demo ? null : h('button', {
          class: 'primario', type: 'button',
          onclick: () => ir('formulario', {
            paciente: { nombre: '', alias: '', telefono: '', pais: estado.ajustes.pais }, volverA: 'pacientes',
          }),
        }, 'Agregar paciente')),
    );
  }

  function vistaFormulario() {
    const p = vista.paciente;
    const volverA = vista.volverA ?? 'pacientes';
    const editando = Boolean(p.id);

    const nombre = h('input', { id: 'f-nombre', type: 'text', value: p.nombre, autocomplete: 'off', required: true });
    const pais = selectorDePais({ id: 'f-pais', conOtro: true });
    pais.value = p.pais ?? estado.ajustes.pais;
    const prefijo = h('span', { class: 'prefijo', 'aria-hidden': 'true' });
    const telefono = h('input', {
      id: 'f-telefono', type: 'text', value: p.telefono, autocomplete: 'off', inputMode: 'tel',
    });
    const alias = h('input', { id: 'f-alias', type: 'text', value: p.alias, autocomplete: 'off' });
    const filaTelefono = h('div', { class: 'telefono-fila' }, prefijo, telefono);
    const pistaTelefono = h('p', { class: 'pista', 'aria-live': 'polite' });
    const errorGeneral = h('p', { class: 'error-campo', role: 'alert' });
    const guardar = h('button', { class: 'primario', type: 'submit' }, 'Guardar');

    async function revisarTelefono(mostrarError) {
      if (!telefono.value.trim()) {
        pistaTelefono.textContent = '';
        pistaTelefono.className = 'pista';
        return;
      }
      const r = await api.validarTelefono(telefono.value, pais.value);
      if (r.ok) {
        pistaTelefono.textContent = `Se guardará como ${r.formato}`;
        pistaTelefono.className = 'pista pista--ok';
      } else {
        pistaTelefono.textContent = mostrarError ? r.error : '';
        pistaTelefono.className = mostrarError ? 'error-campo' : 'pista';
      }
    }
    // El prefijo se muestra al lado del número para que se vea qué país se está usando.
    function mostrarPrefijo() {
      const elegido = estado.paises.find((x) => x.codigo === pais.value);
      const propio = /^\s*(\+|00)/.test(telefono.value); // si el número ya trae su «+», el prefijo no se usa
      prefijo.hidden = !elegido;
      prefijo.textContent = elegido ? `+${elegido.prefijo}` : '';
      prefijo.classList.toggle('prefijo--omitido', propio);
      telefono.placeholder = elegido ? 'Número, sin el código del país' : '+1 202 555 0123';
      filaTelefono.classList.toggle('telefono-fila--sola', !elegido);
    }
    telefono.addEventListener('input', () => { mostrarPrefijo(); revisarTelefono(false); });
    telefono.addEventListener('blur', () => revisarTelefono(true));
    pais.addEventListener('change', () => { mostrarPrefijo(); revisarTelefono(Boolean(telefono.value.trim())); });
    mostrarPrefijo();
    if (p.telefono) revisarTelefono(false);

    const formulario = h(
      'form', { class: 'formulario', novalidate: true },
      h('div', { class: 'campo' }, h('label', { htmlFor: 'f-nombre' }, 'Nombre del paciente'), nombre),
      h('div', { class: 'campo' }, h('label', { htmlFor: 'f-pais' }, 'País del WhatsApp'), pais),
      h('div', { class: 'campo' },
        h('label', { htmlFor: 'f-telefono' }, 'Número de WhatsApp'), filaTelefono,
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
        id: p.id, nombre: nombre.value, telefono: telefono.value, pais: pais.value, alias: alias.value,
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
    const pais = selectorDePais({ id: 'a-pais', conOtro: false });
    pais.value = a.pais;
    const aviso = h('input', { id: 'a-aviso', type: 'checkbox', checked: a.avisoDiario });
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
        h('label', { class: 'casilla', htmlFor: 'a-aviso' }, aviso, 'Abrir el panel solo una vez al día, si hay mensajes por enviar'),
        h('label', { htmlFor: 'a-hora' }, 'A partir de las'), hora,
        h('p', { class: 'pista' }, 'Sin sonidos ni globos: solo se abre el panel, sin quitarte lo que estás escribiendo.')),
      h('div', { class: 'campo' },
        h('label', { htmlFor: 'a-pais' }, 'País que aparece primero al agregar un paciente'), pais,
        h('p', { class: 'pista' }, 'Cada paciente tiene su propio país; esto solo ahorra un clic.')),
      estado.empaquetada
        ? h('label', { class: 'casilla', htmlFor: 'a-iniciar' }, iniciar, 'Abrir la burbuja al encender el computador (solo si hay algo por enviar)')
        : h('p', { class: 'pista' }, 'La apertura al encender el computador solo funciona en la aplicación instalada.'),
      error,
      h('div', { class: 'acciones-formulario' },
        guardar,
        h('button', { class: 'secundario', type: 'button', onclick: () => ir('principal') }, 'Cancelar')),
      h('hr'),
      h('div', { class: 'campo' },
        h('span', { class: 'campo__titulo' }, 'Para Bruno'),
        h('div', { class: 'acciones-formulario' },
          h('button', { class: 'secundario', type: 'button', onclick: () => ir('mejoras', { volverA: 'ajustes' }) }, 'Comentarios y mejoras'),
          h('button', { class: 'secundario', type: 'button', onclick: () => ir('historial', { volverA: 'ajustes' }) }, 'Historial y copias'),
          h('button', { class: 'secundario', type: 'button', onclick: () => ir('exportar', { volverA: 'ajustes' }) }, 'Exportar aplicación para Bruno')),
        h('p', { class: 'pista' }, estado.ajustes.whatsappBruno
          ? `WhatsApp de Bruno: +${estado.ajustes.whatsappBruno}`
          : 'Todavía no está el WhatsApp de Bruno (se escribe una vez, al enviarle algo).'),
        h('div', { class: 'acciones-formulario' },
          h('button', { class: 'texto', type: 'button', onclick: () => ir('numero-bruno', { volverA: 'ajustes' }) },
            estado.ajustes.whatsappBruno ? 'Cambiar el WhatsApp de Bruno' : 'Escribir el WhatsApp de Bruno')),
        estado.version ? h('p', { class: 'pista' }, `Versión ${estado.version}`) : null),
      h('hr'),
      h('button', { class: 'secundario peligro', type: 'button', onclick: () => api.salir() }, 'Cerrar la burbuja'),
      h('p', { class: 'pista' }, 'Para volver a abrirla, usa el acceso directo «Burbuja de recordatorios» del escritorio.'),
    );

    formulario.addEventListener('submit', async (e) => {
      e.preventDefault();
      error.textContent = '';
      guardar.disabled = true;
      guardar.textContent = 'Guardando…';
      const r = await api.guardarAjustes({
        calendarioUrl: direccion.value, mensaje: mensaje.value, horaAviso: hora.value,
        pais: pais.value, avisoDiario: aviso.checked,
        abrirAlIniciar: estado.empaquetada ? iniciar.checked : a.abrirAlIniciar,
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

  // ───────────── Para Bruno: comentarios, historial y exportación ─────────────

  // Un botón que pide una segunda pulsación para confirmar (para lo que no se puede deshacer fácil).
  function botonConfirmar({ etiqueta, etiquetaSeguro, clase, alConfirmar }) {
    const boton = h('button', { class: clase, type: 'button' }, etiqueta);
    let confirmando = false;
    boton.addEventListener('click', async () => {
      if (!confirmando) {
        confirmando = true;
        boton.textContent = etiquetaSeguro;
        return;
      }
      boton.disabled = true;
      await alConfirmar();
    });
    return boton;
  }

  // El WhatsApp de Bruno no viene en el código: se escribe una vez aquí y queda guardado solo en este computador.
  function formularioNumeroBruno({ alGuardar, etiqueta = 'Guardar número' }) {
    const pais = selectorDePais({ id: 'b-pais', conOtro: true });
    pais.value = estado.ajustes.pais;
    const prefijo = h('span', { class: 'prefijo', 'aria-hidden': 'true' });
    const telefono = h('input', { id: 'b-telefono', type: 'text', autocomplete: 'off', inputMode: 'tel' });
    const fila = h('div', { class: 'telefono-fila' }, prefijo, telefono);
    const error = h('p', { class: 'error-campo', role: 'alert' });
    const guardar = h('button', { class: 'primario', type: 'submit' }, etiqueta);

    function mostrarPrefijo() {
      const elegido = estado.paises.find((x) => x.codigo === pais.value);
      prefijo.hidden = !elegido;
      prefijo.textContent = elegido ? `+${elegido.prefijo}` : '';
      prefijo.classList.toggle('prefijo--omitido', /^\s*(\+|00)/.test(telefono.value));
      telefono.placeholder = elegido ? 'Número, sin el código del país' : '+56 9 1234 5678';
      fila.classList.toggle('telefono-fila--sola', !elegido);
    }
    telefono.addEventListener('input', mostrarPrefijo);
    pais.addEventListener('change', mostrarPrefijo);
    mostrarPrefijo();

    const formulario = h(
      'form', { class: 'formulario formulario--compacto', novalidate: true },
      h('div', { class: 'campo' }, h('label', { htmlFor: 'b-pais' }, 'País del WhatsApp de Bruno'), pais),
      h('div', { class: 'campo' }, h('label', { htmlFor: 'b-telefono' }, 'Número de WhatsApp de Bruno'), fila),
      error,
      h('div', { class: 'acciones-formulario' }, guardar),
    );
    formulario.addEventListener('submit', async (e) => {
      e.preventDefault();
      error.textContent = '';
      guardar.disabled = true;
      const r = await api.guardarNumeroBruno(telefono.value, pais.value);
      if (!r.ok) {
        error.textContent = r.error;
        guardar.disabled = false;
        return;
      }
      estado = r.estado;
      alGuardar();
    });
    return formulario;
  }

  function vistaNumeroBruno() {
    const volverA = vista.volverA ?? 'ajustes';
    const actual = estado.ajustes.whatsappBruno;
    const quitar = h('button', { class: 'secundario peligro', type: 'button' }, 'Quitar el número');
    quitar.addEventListener('click', async () => {
      quitar.disabled = true;
      const r = await api.guardarNumeroBruno('', '');
      estado = r.estado;
      ir(volverA);
    });
    return ventana(
      'WhatsApp de Bruno',
      cabeceraSecundaria('WhatsApp de Bruno', volverA),
      h('div', { class: 'cuerpo' },
        h('p', { class: 'pista pista--arriba' },
          'Es el número al que se abre WhatsApp cuando le envías tus comentarios o la exportación. Se escribe una sola vez y queda guardado solo en este computador.'),
        actual ? h('p', { class: 'aviso' }, `Ahora está guardado: +${actual}`) : null,
        formularioNumeroBruno({ etiqueta: actual ? 'Cambiar el número' : 'Guardar número', alGuardar: () => ir(volverA) }),
        actual ? h('div', { class: 'acciones-formulario acciones-formulario--arriba' }, quitar) : null),
    );
  }

  function vistaMejoras() {
    const volverA = vista.volverA ?? 'principal';
    const notas = estado.mejoras.notas;
    const pendientes = notas.filter((n) => !n.enviadoEn);
    const enviadas = notas.filter((n) => n.enviadoEn);

    const texto = h('textarea', {
      id: 'm-texto', rows: 4, maxLength: 600, placeholder: 'Por ejemplo: «El botón de enviar queda muy chico»',
    });
    const error = h('p', { class: 'error-campo', role: 'alert' });
    const guardar = h('button', { class: 'primario', type: 'submit' }, 'Guardar comentario');
    const formulario = h(
      'form', { class: 'formulario', novalidate: true },
      h('p', { class: 'pista' },
        'Anota aquí lo que falle o lo que te gustaría mejorar. Todo queda guardado en la aplicación y, cuando quieras (por ejemplo una vez por semana), se lo envías a Bruno.'),
      h('div', { class: 'campo' },
        h('label', { htmlFor: 'm-texto' }, '¿Qué falla o qué te gustaría mejorar?'), texto,
        h('p', { class: 'pista' }, 'Una idea por comentario. No escribas nombres ni datos de pacientes.')),
      error,
      h('div', { class: 'acciones-formulario' }, guardar),
    );
    formulario.addEventListener('submit', async (e) => {
      e.preventDefault();
      error.textContent = '';
      guardar.disabled = true;
      const r = await api.agregarMejora(texto.value);
      if (!r.ok) {
        error.textContent = r.error;
        guardar.disabled = false;
        return;
      }
      estado = r.estado;
      ir('mejoras', { volverA, confirmar: vista.confirmar });
    });

    const cuerpo = h('div', { class: 'cuerpo' });

    // Después de abrir WhatsApp no se sabe si de verdad se envió: se le pregunta (arriba, para que se vea).
    const c = vista.confirmar;
    if (c) {
      cuerpo.append(h('div', { class: 'aviso', role: 'status' },
        h('p', { class: 'aviso__texto' },
          `Se abrió WhatsApp con ${c.ids.length} comentario${c.ids.length === 1 ? '' : 's'} para Bruno. Cuando lo hayas enviado, avísame para dejarlos marcados.`),
        c.quedan ? h('p', { class: 'pista' }, `Quedan ${c.quedan} más: después de marcar estos, aprieta el botón otra vez para enviar el resto.`) : null,
        c.cortadas ? h('p', { class: 'pista' }, 'Un comentario era muy largo y se mandó cortado; viene completo en la exportación.') : null,
        h('div', { class: 'acciones-formulario' },
          h('button', {
            class: 'primario', type: 'button',
            onclick: async (e) => {
              e.currentTarget.disabled = true;
              estado = await api.marcarMejorasEnviadas(c.ids);
              ir('mejoras', { volverA });
            },
          }, 'Ya lo envié'),
          h('button', { class: 'secundario', type: 'button', onclick: () => ir('mejoras', { volverA }) }, 'Todavía no'))));
    }
    cuerpo.append(formulario);

    const filaNota = (n) => h('div', { class: 'fila fila--nota' },
      h('div', { class: 'fila__texto' },
        h('div', { class: 'fila__detalle' }, n.enviadoEn ? `${fechaCorta(n.creadoEn)} · enviado a Bruno el ${fechaCorta(n.enviadoEn)}` : fechaCorta(n.creadoEn)),
        h('div', { class: 'nota__texto' }, n.texto)),
      n.enviadoEn ? null : botonConfirmar({
        etiqueta: 'Borrar', etiquetaSeguro: '¿Seguro?', clase: 'texto peligro',
        alConfirmar: async () => { estado = await api.borrarMejora(n.id); ir('mejoras', { volverA, confirmar: vista.confirmar }); },
      }));

    if (pendientes.length) {
      const enviar = h('button', { class: 'primario', type: 'button' }, 'Enviarle todo a Bruno por WhatsApp');
      const errorEnvio = h('p', { class: 'error-campo', role: 'alert' });
      enviar.addEventListener('click', async () => {
        enviar.disabled = true;
        const r = await api.enviarMejorasPorWhatsApp();
        if (!r.ok) {
          errorEnvio.textContent = r.error;
          enviar.disabled = false;
          if (r.faltaNumero) ir('mejoras', { volverA, confirmar: vista.confirmar });
          return;
        }
        ir('mejoras', { volverA, confirmar: { ids: r.ids, quedan: r.quedan, cortadas: r.cortadas } });
      });
      // Sin el número de Bruno todavía no se puede enviar: primero se le pide (una sola vez).
      const envio = estado.ajustes.whatsappBruno
        ? h('div', { class: 'acciones-formulario acciones-formulario--arriba' }, enviar, errorEnvio)
        : h('div', { class: 'aviso' },
          h('p', { class: 'aviso__texto' }, 'Antes de enviar, escribe el WhatsApp de Bruno. Se pide una sola vez y queda guardado solo en este computador.'),
          formularioNumeroBruno({ etiqueta: 'Guardar número', alGuardar: () => ir('mejoras', { volverA, confirmar: vista.confirmar }) }));
      cuerpo.append(
        h('section', { class: 'grupo' },
          h('h2', { class: 'grupo__titulo' }, `Pendientes de enviar (${pendientes.length})`),
          pendientes.map(filaNota),
          envio));
    } else if (!enviadas.length) {
      cuerpo.append(h('p', { class: 'vacio' }, 'Todavía no hay comentarios.'));
    } else {
      cuerpo.append(h('p', { class: 'vacio' }, 'No tienes comentarios pendientes: ya se los enviaste todos a Bruno.'));
    }
    if (enviadas.length) {
      cuerpo.append(h('section', { class: 'grupo' },
        h('h2', { class: 'grupo__titulo' }, `Ya enviados (${enviadas.length})`), enviadas.map(filaNota)));
    }

    return ventana(
      'Comentarios para Bruno',
      cabeceraSecundaria('Comentarios para Bruno', volverA),
      cuerpo,
      h('footer', { class: 'pie' },
        h('button', { class: 'secundario', type: 'button', onclick: () => ir('exportar', { volverA: 'mejoras' }) },
          'Exportar aplicación para Bruno')),
    );
  }

  const MOTIVOS_COPIA = {
    diaria: 'Copia del día',
    manual: 'Copia hecha a mano',
    'antes-de-volver': 'Guardada antes de volver atrás',
  };

  function vistaHistorial() {
    const volverA = vista.volverA ?? 'ajustes';
    if (!vista.copias && !vista.cargando) {
      const esta = vista; // si mientras tanto se cambió de pantalla, la respuesta se descarta
      esta.cargando = true;
      api.listarCopias().then((copias) => {
        esta.copias = copias;
        esta.cargando = false;
        if (vista === esta) pintar();
      });
    }
    const copias = vista.copias ?? [];

    const cuerpo = h('div', { class: 'cuerpo' },
      h('p', { class: 'pista pista--arriba' },
        'La aplicación guarda una copia de tus pacientes y de tus ajustes la primera vez que se abre cada día. Si algo sale mal, puedes volver a una de esas copias.'),
      h('p', { class: 'pista' },
        'Volver atrás cambia los pacientes, los mensajes ya enviados y el texto del recordatorio. No toca tu calendario ni tus comentarios. Antes de volver, la aplicación guarda cómo estaba todo, por si te arrepientes.'));
    if (vista.listo) cuerpo.append(h('p', { class: 'aviso', role: 'status' }, vista.listo));
    if (vista.error) cuerpo.append(h('p', { class: 'aviso aviso--error', role: 'alert' }, vista.error));

    const ahora = h('button', { class: 'secundario', type: 'button' }, 'Hacer una copia ahora');
    ahora.addEventListener('click', async () => {
      ahora.disabled = true;
      const nuevas = await api.copiarAhora();
      vista = { nombre: 'historial', volverA, copias: nuevas, listo: 'Copia guardada.' };
      pintar();
    });
    cuerpo.append(h('div', { class: 'acciones-formulario acciones-formulario--arriba' }, ahora));

    if (!vista.copias) cuerpo.append(h('p', { class: 'vacio' }, 'Buscando las copias…'));
    else if (!copias.length) cuerpo.append(h('p', { class: 'vacio' }, 'Todavía no hay copias. La primera se guarda al abrir la aplicación.'));
    for (const c of copias) {
      const hora = c.creadoEn ? ` · ${horaLocal(c.creadoEn)}` : '';
      cuerpo.append(h('div', { class: 'fila' },
        h('div', { class: 'fila__texto' },
          h('div', { class: 'fila__nombre' }, `${fechaCorta(`${c.fecha}T12:00:00`)}${hora}`),
          h('div', { class: 'fila__detalle' }, `${MOTIVOS_COPIA[c.motivo] ?? 'Copia'} · ${c.pacientes} paciente${c.pacientes === 1 ? '' : 's'}`)),
        botonConfirmar({
          etiqueta: 'Volver a esta', etiquetaSeguro: '¿Seguro? Volver', clase: 'secundario',
          alConfirmar: async () => {
            const r = await api.restaurarCopia(c.id);
            if (r.ok) {
              estado = r.estado;
              vista = { nombre: 'historial', volverA, copias: r.copias, listo: `Listo: volviste a la copia del ${fechaCorta(`${c.fecha}T12:00:00`)}.` };
            } else {
              vista = { nombre: 'historial', volverA, copias, error: r.error };
            }
            pintar();
          },
        })));
    }
    return ventana('Historial y copias', cabeceraSecundaria('Historial y copias', volverA), cuerpo);
  }

  function vistaExportar() {
    const volverA = vista.volverA ?? 'ajustes';
    const sin = h('input', { id: 'x-sin', type: 'radio', name: 'x-datos', value: 'sin', checked: true });
    const con = h('input', { id: 'x-con', type: 'radio', name: 'x-datos', value: 'con' });
    const conDatos = () => con.checked;
    const resultado = h('div', { class: 'resultado', 'aria-live': 'polite' });
    const guardar = h('button', { class: 'primario', type: 'button' }, 'Guardar archivo');

    // Si todavía no está el número de Bruno, se pide aquí mismo; al guardarlo aparece el botón de WhatsApp.
    function zonaNumero(usadoConDatos) {
      const zona = h('div', { class: 'aviso' },
        h('p', { class: 'aviso__texto' }, 'Para abrir WhatsApp con Bruno, escribe su número. Se pide una sola vez y queda guardado solo en este computador.'));
      zona.append(formularioNumeroBruno({
        etiqueta: 'Guardar número',
        alGuardar: () => zona.replaceChildren(
          h('button', { class: 'primario', type: 'button', onclick: () => api.exportacionPorWhatsApp(usadoConDatos) }, 'Abrir WhatsApp con Bruno')),
      }));
      return zona;
    }

    guardar.addEventListener('click', async () => {
      guardar.disabled = true;
      resultado.replaceChildren();
      const usadoConDatos = conDatos();
      const r = await api.exportarAplicacion(usadoConDatos);
      guardar.disabled = false;
      if (r.cancelado) return;
      if (!r.ok) {
        resultado.append(h('p', { class: 'aviso aviso--error', role: 'alert' }, r.error));
        return;
      }
      const pendientes = estado.mejoras.pendientes;
      resultado.append(h('div', { class: 'aviso', role: 'status' },
        h('p', { class: 'aviso__texto' }, `Listo. Guardé «${r.nombre}» en la carpeta «${r.carpeta}».`),
        h('p', { class: 'pista' },
          'Para enviárselo: abre WhatsApp con Bruno, aprieta el clip, elige «Documento» y selecciona ese archivo.'),
        h('div', { class: 'acciones-formulario' },
          h('button', { class: 'secundario', type: 'button', onclick: () => api.mostrarExportacion() }, 'Mostrar el archivo'),
          estado.ajustes.whatsappBruno
            ? h('button', { class: 'primario', type: 'button', onclick: () => api.exportacionPorWhatsApp(usadoConDatos) }, 'Abrir WhatsApp con Bruno')
            : null),
        estado.ajustes.whatsappBruno ? null : zonaNumero(usadoConDatos),
        pendientes
          ? h('div', { class: 'acciones-formulario acciones-formulario--arriba' },
            h('p', { class: 'pista' }, 'El archivo lleva todos tus comentarios. Cuando se lo hayas enviado, puedes dejarlos marcados:'),
            h('button', {
              class: 'secundario', type: 'button',
              onclick: async (e) => {
                e.currentTarget.disabled = true;
                estado = await api.marcarMejorasEnviadas(estado.mejoras.notas.filter((n) => !n.enviadoEn).map((n) => n.id));
                ir('mejoras', { volverA: 'ajustes' });
              },
            }, `Ya lo envié: marcar mis ${pendientes} comentario${pendientes === 1 ? '' : 's'}`))
          : null));
    });

    const opcion = (entrada, titulo, detalle) => h('div', { class: 'campo' },
      h('label', { class: 'casilla', htmlFor: entrada.id }, entrada,
        h('span', {}, h('strong', {}, titulo), h('br'), h('span', { class: 'pista' }, detalle))));

    return ventana(
      'Exportar aplicación para Bruno',
      cabeceraSecundaria('Exportar aplicación para Bruno', volverA),
      h('div', { class: 'cuerpo' },
        h('div', { class: 'formulario' },
          h('p', { class: 'pista' },
            'Arma un solo archivo para enviárselo a Bruno, por si necesita revisar o cambiar algo en la aplicación. Elige qué lleva:'),
          opcion(sin, 'Sin datos de pacientes',
            'Lleva la aplicación, tus ajustes, tus comentarios y el registro de errores. No lleva pacientes ni historial.'),
          opcion(con, 'Con datos de pacientes e historial',
            'Además lleva tus pacientes, los mensajes ya enviados y todo el historial de copias diarias. Son datos de salud: envíalo solo a Bruno.'),
          h('p', { class: 'pista' }, 'Nunca se envía la dirección secreta de tu calendario.'),
          h('div', { class: 'acciones-formulario' }, guardar),
          resultado)),
    );
  }

  // ───────────── Dibujar ─────────────

  function pintar() {
    if (!estado) return;
    const nodo = {
      pacientes: vistaPacientes, formulario: vistaFormulario, ajustes: vistaAjustes,
      mejoras: vistaMejoras, historial: vistaHistorial, exportar: vistaExportar, 'numero-bruno': vistaNumeroBruno,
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
    verEnviados = false;
    pintar();
  });
  api.obtenerEstado().then((inicial) => {
    estado = inicial;
    pintar();
  });
})();
