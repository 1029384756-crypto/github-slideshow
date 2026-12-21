'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { PLANTILLA_POR_DEFECTO } = require('./recordatorios');

function datosIniciales() {
  return {
    ajustes: {
      calendarioCifrado: '', // dirección secreta iCal (cifrada)
      mensaje: PLANTILLA_POR_DEFECTO,
      horaAviso: '08:00',
      codigoPais: '',
      abrirAlIniciar: true,
      posicion: null, // { x, y } de la burbuja
    },
    pacientes: [], // { id, nombre, telefono, alias: [] }
    enviados: {}, // { [idSesion]: fechaISO }
    ignorados: [], // títulos normalizados que no son pacientes
    ultimoAviso: '', // AAAA-MM-DD del último aviso del día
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
      return { ...base, ...leido, ajustes: { ...base.ajustes, ...leido.ajustes } };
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
