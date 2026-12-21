'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { claveDia } = require('./fechas');

// Una copia por día, guardada la primera vez que se abre la aplicación ese día, para poder
// volver atrás si algo sale mal. Cada copia es un archivo chico en la carpeta «historial».
//
// Qué guarda: pacientes, marcas de enviado, eventos ignorados y el mensaje/hora/país.
// Qué NO guarda ni toca al volver atrás: la dirección secreta del calendario y las notas de mejoras.

const DIAS_DE_COPIAS_DIARIAS = 60;
const MAXIMO_OTRAS_COPIAS = 20;
const NOMBRE_VALIDO = /^\d{4}-\d{2}-\d{2}(-\d{6}-(manual|antes-de-volver))?$/;
const CAMPOS_DE_AJUSTES = ['mensaje', 'horaAviso', 'avisoDiario', 'pais'];

const dos = (n) => String(n).padStart(2, '0');
const sufijoDeHora = (d) => `${dos(d.getHours())}${dos(d.getMinutes())}${dos(d.getSeconds())}`;
const clonar = (valor) => JSON.parse(JSON.stringify(valor));

/** Lo que se guarda en una copia: datos de pacientes y ajustes de uso, nada secreto. */
function instantanea(datos) {
  const ajustes = {};
  for (const campo of CAMPOS_DE_AJUSTES) ajustes[campo] = datos.ajustes?.[campo];
  return clonar({
    pacientes: datos.pacientes ?? [],
    enviados: datos.enviados ?? {},
    ignorados: datos.ignorados ?? [],
    ajustes,
  });
}

/** Pone en `datos` lo que trae una copia. No toca el calendario, las notas ni la posición. */
function aplicarCopia(datos, copia) {
  const guardado = copia?.datos;
  if (!guardado || !Array.isArray(guardado.pacientes)) throw new Error('La copia no tiene el formato esperado.');
  datos.pacientes = clonar(guardado.pacientes);
  datos.enviados = clonar(guardado.enviados ?? {});
  datos.ignorados = clonar(guardado.ignorados ?? []);
  for (const campo of CAMPOS_DE_AJUSTES) {
    if (guardado.ajustes?.[campo] !== undefined) datos.ajustes[campo] = guardado.ajustes[campo];
  }
}

class Historial {
  constructor(carpetaDeDatos) {
    this.carpeta = path.join(carpetaDeDatos, 'historial');
    fs.mkdirSync(this.carpeta, { recursive: true });
  }

  #ruta(id) {
    if (!NOMBRE_VALIDO.test(String(id))) throw new Error('Esa copia no existe.');
    return path.join(this.carpeta, `${id}.json`);
  }

  #escribir(id, motivo, datos, ahora, version) {
    const contenido = {
      formato: 1,
      motivo,
      creadoEn: ahora.toISOString(),
      version,
      datos: instantanea(datos),
    };
    const ruta = this.#ruta(id);
    fs.writeFileSync(`${ruta}.tmp`, JSON.stringify(contenido, null, 2));
    fs.renameSync(`${ruta}.tmp`, ruta);
  }

  /** La copia del día: solo se crea si todavía no hay una de hoy. Devuelve su id si la creó. */
  guardarDiaria(datos, ahora = new Date(), version = '') {
    const id = claveDia(ahora);
    if (fs.existsSync(this.#ruta(id))) return null;
    this.#escribir(id, 'diaria', datos, ahora, version);
    this.limpiar();
    return id;
  }

  /** Copias fuera de horario: «manual» (botón) o «antes-de-volver» (antes de restaurar otra). */
  guardarExtra(motivo, datos, ahora = new Date(), version = '') {
    if (!['manual', 'antes-de-volver'].includes(motivo)) throw new Error('Motivo de copia no válido.');
    const id = `${claveDia(ahora)}-${sufijoDeHora(ahora)}-${motivo}`;
    this.#escribir(id, motivo, datos, ahora, version);
    this.limpiar();
    return id;
  }

  leer(id) {
    const copia = JSON.parse(fs.readFileSync(this.#ruta(id), 'utf8'));
    if (!copia?.datos) throw new Error('La copia está dañada.');
    return copia;
  }

  /** Las más nuevas primero. Una copia dañada no tumba la lista: simplemente se salta. */
  listar() {
    const lista = [];
    for (const archivo of fs.readdirSync(this.carpeta)) {
      const id = archivo.replace(/\.json$/, '');
      if (!archivo.endsWith('.json') || !NOMBRE_VALIDO.test(id)) continue;
      try {
        const copia = this.leer(id);
        lista.push({
          id,
          fecha: id.slice(0, 10),
          motivo: copia.motivo ?? 'diaria',
          creadoEn: copia.creadoEn ?? '',
          version: copia.version ?? '',
          pacientes: copia.datos.pacientes.length,
        });
      } catch { /* archivo dañado: se ignora */ }
    }
    return lista.sort((a, b) => (a.id < b.id ? 1 : -1));
  }

  limpiar() {
    const todas = this.listar();
    const diarias = todas.filter((c) => c.motivo === 'diaria').slice(DIAS_DE_COPIAS_DIARIAS);
    const otras = todas.filter((c) => c.motivo !== 'diaria').slice(MAXIMO_OTRAS_COPIAS);
    for (const copia of [...diarias, ...otras]) fs.rmSync(this.#ruta(copia.id), { force: true });
  }

  /** Para la exportación con datos: todas las copias tal como están guardadas. */
  contenidos() {
    return this.listar().map((c) => ({ id: c.id, texto: fs.readFileSync(this.#ruta(c.id), 'utf8') }));
  }
}

module.exports = { Historial, instantanea, aplicarCopia, DIAS_DE_COPIAS_DIARIAS, MAXIMO_OTRAS_COPIAS };
