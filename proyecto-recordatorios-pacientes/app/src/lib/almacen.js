'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { PAIS_POR_DEFECTO, paisDeNumero } = require('./paises');
const { PLANTILLA_POR_DEFECTO } = require('./recordatorios');

function datosIniciales() {
  return {
    ajustes: {
      calendarioCifrado: '', // dirección secreta iCal (cifrada)
      mensaje: PLANTILLA_POR_DEFECTO,
      horaAviso: '08:00',
      avisoDiario: false, // si se enciende: abrir el panel solo a la hora del aviso, si hay mensajes por enviar
      pais: PAIS_POR_DEFECTO, // país que aparece elegido al agregar un paciente
      whatsappBruno: '', // WhatsApp de Bruno (solo dígitos): se escribe una vez en la aplicación, nunca va en el código
      abrirAlIniciar: true,
      posicion: null, // { x, y } de la burbuja
    },
    pacientes: [], // { id, nombre, telefono, alias: [] }
    enviados: {}, // { [idSesion]: fechaISO }
    ignorados: [], // títulos normalizados que no son pacientes
    ultimoAviso: '', // AAAA-MM-DD del último aviso del día
    mejoras: [], // notas para Bruno: { id, creadoEn, texto, enviadoEn }
  };
}

// Guarda todo en un solo archivo JSON dentro de la carpeta de datos de la aplicación.
class Almacen {
  constructor(carpeta) {
    this.archivo = path.join(carpeta, 'datos.json');
    fs.mkdirSync(carpeta, { recursive: true });
    this.datos = this.#leer();
  }

  #leer() {
    const base = datosIniciales();
    if (!fs.existsSync(this.archivo)) return base;
    try {
      const leido = JSON.parse(fs.readFileSync(this.archivo, 'utf8'));
      const datos = { ...base, ...leido, ajustes: { ...base.ajustes, ...leido.ajustes } };
      // Versiones anteriores guardaban el código de país como número (por ejemplo "56").
      if (datos.ajustes.codigoPais !== undefined) {
        if (leido.ajustes?.pais === undefined) {
          datos.ajustes.pais = paisDeNumero(datos.ajustes.codigoPais)?.codigo ?? base.ajustes.pais;
        }
        delete datos.ajustes.codigoPais;
      }
      if (!Array.isArray(datos.mejoras)) datos.mejoras = [];
      return datos;
    } catch {
      // Archivo dañado: se aparta para no perderlo y se empieza de cero.
      const apartado = this.archivo.replace(/\.json$/, `.danado-${Date.now()}.json`);
      fs.renameSync(this.archivo, apartado);
      return base;
    }
  }

  guardar() {
    const temporal = `${this.archivo}.tmp`;
    fs.writeFileSync(temporal, JSON.stringify(this.datos, null, 2));
    fs.renameSync(temporal, this.archivo);
  }

  // Borra los envíos de hace más de 30 días para que el archivo no crezca sin fin.
  limpiarEnviados(ahora = new Date()) {
    const limite = ahora.getTime() - 30 * 86400000;
    for (const [id, cuando] of Object.entries(this.datos.enviados)) {
      if (new Date(cuando).getTime() < limite) delete this.datos.enviados[id];
    }
  }
}

module.exports = { Almacen, datosIniciales };
