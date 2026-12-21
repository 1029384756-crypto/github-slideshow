'use strict';

const zlib = require('node:zlib');

// Un escritor de archivos ZIP mínimo (sin dependencias): lo justo para armar la exportación.
// Cada archivo se comprime con deflate; los nombres van en UTF-8.

const TABLA_CRC = (() => {
  const tabla = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[n] = c >>> 0;
  }
  return tabla;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) c = TABLA_CRC[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function fechaDos(fecha) {
  const anio = Math.max(fecha.getFullYear(), 1980);
  const hora = (fecha.getHours() << 11) | (fecha.getMinutes() << 5) | (fecha.getSeconds() >> 1);
  const dia = ((anio - 1980) << 9) | ((fecha.getMonth() + 1) << 5) | fecha.getDate();
  return { hora, dia };
}

/**
 * `entradas`: [{ nombre: 'carpeta/archivo.txt', datos: string | Buffer }]
 * Devuelve el contenido completo del .zip como Buffer.
 */
function crearZip(entradas, fecha = new Date()) {
  const { hora, dia } = fechaDos(fecha);
  const partes = [];
  const central = [];
  let posicion = 0;

  for (const entrada of entradas) {
    const nombre = Buffer.from(String(entrada.nombre).replace(/\\/g, '/'), 'utf8');
    if (!nombre.length || nombre.length > 0xffff) throw new Error('Nombre de archivo no válido para el ZIP.');
    const original = Buffer.isBuffer(entrada.datos) ? entrada.datos : Buffer.from(String(entrada.datos), 'utf8');
    const comprimido = zlib.deflateRawSync(original, { level: 9 });
    const crc = crc32(original);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // versión necesaria
    local.writeUInt16LE(0x0800, 6); // nombres en UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(hora, 10);
    local.writeUInt16LE(dia, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comprimido.length, 18);
    local.writeUInt32LE(original.length, 22);
    local.writeUInt16LE(nombre.length, 26);
    local.writeUInt16LE(0, 28);

    const registro = Buffer.alloc(46);
    registro.writeUInt32LE(0x02014b50, 0);
    registro.writeUInt16LE(20, 4); // versión que lo creó
    registro.writeUInt16LE(20, 6); // versión necesaria
    registro.writeUInt16LE(0x0800, 8);
    registro.writeUInt16LE(8, 10);
    registro.writeUInt16LE(hora, 12);
    registro.writeUInt16LE(dia, 14);
    registro.writeUInt32LE(crc, 16);
    registro.writeUInt32LE(comprimido.length, 20);
    registro.writeUInt32LE(original.length, 24);
    registro.writeUInt16LE(nombre.length, 28);
    registro.writeUInt32LE(posicion, 42);

    partes.push(local, nombre, comprimido);
    central.push(registro, nombre);
    posicion += local.length + nombre.length + comprimido.length;
  }

  const directorio = Buffer.concat(central);
  const final = Buffer.alloc(22);
  final.writeUInt32LE(0x06054b50, 0);
  final.writeUInt16LE(entradas.length, 8);
  final.writeUInt16LE(entradas.length, 10);
  final.writeUInt32LE(directorio.length, 12);
  final.writeUInt32LE(posicion, 16);
  return Buffer.concat([...partes, directorio, final]);
}

/** Lector mínimo, solo para las pruebas y para revisar lo que se exporta. */
function leerZip(buffer) {
  const fin = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (fin < 0) throw new Error('No es un ZIP.');
  const cantidad = buffer.readUInt16LE(fin + 10);
  let p = buffer.readUInt32LE(fin + 16);
  const archivos = [];
  for (let i = 0; i < cantidad; i += 1) {
    if (buffer.readUInt32LE(p) !== 0x02014b50) throw new Error('Directorio del ZIP dañado.');
    const metodo = buffer.readUInt16LE(p + 10);
    const crc = buffer.readUInt32LE(p + 16);
    const tamComprimido = buffer.readUInt32LE(p + 20);
    const tamOriginal = buffer.readUInt32LE(p + 24);
    const largoNombre = buffer.readUInt16LE(p + 28);
    const extra = buffer.readUInt16LE(p + 30) + buffer.readUInt16LE(p + 32);
    const inicioLocal = buffer.readUInt32LE(p + 42);
    const nombre = buffer.toString('utf8', p + 46, p + 46 + largoNombre);
    const datosDesde = inicioLocal + 30 + buffer.readUInt16LE(inicioLocal + 26) + buffer.readUInt16LE(inicioLocal + 28);
    const crudo = buffer.subarray(datosDesde, datosDesde + tamComprimido);
    const datos = metodo === 8 ? zlib.inflateRawSync(crudo) : crudo;
    if (datos.length !== tamOriginal || crc32(datos) !== crc) throw new Error(`El archivo «${nombre}» está dañado.`);
    archivos.push({ nombre, datos });
    p += 46 + largoNombre + extra;
  }
  return archivos;
}

module.exports = { crearZip, leerZip, crc32 };
