'use strict';

// Países que se pueden elegir para el WhatsApp de un paciente. No hace falta que esté
// el mundo entero: para cualquier otro país se escribe el número completo con «+».
const PAISES = [
  { codigo: 'DE', nombre: 'Alemania', prefijo: '49' },
  { codigo: 'AR', nombre: 'Argentina', prefijo: '54' },
  { codigo: 'AU', nombre: 'Australia', prefijo: '61' },
  { codigo: 'BO', nombre: 'Bolivia', prefijo: '591' },
  { codigo: 'BR', nombre: 'Brasil', prefijo: '55' },
  { codigo: 'CL', nombre: 'Chile', prefijo: '56' },
  { codigo: 'CN', nombre: 'China', prefijo: '86' },
  { codigo: 'CO', nombre: 'Colombia', prefijo: '57' },
  { codigo: 'CR', nombre: 'Costa Rica', prefijo: '506' },
  { codigo: 'CU', nombre: 'Cuba', prefijo: '53' },
  { codigo: 'EC', nombre: 'Ecuador', prefijo: '593' },
  { codigo: 'SV', nombre: 'El Salvador', prefijo: '503' },
  { codigo: 'ES', nombre: 'España', prefijo: '34' },
  { codigo: 'US', nombre: 'Estados Unidos / Canadá', prefijo: '1' },
  { codigo: 'FR', nombre: 'Francia', prefijo: '33' },
  { codigo: 'GT', nombre: 'Guatemala', prefijo: '502' },
  { codigo: 'HN', nombre: 'Honduras', prefijo: '504' },
  { codigo: 'IE', nombre: 'Irlanda', prefijo: '353' },
  { codigo: 'IL', nombre: 'Israel', prefijo: '972' },
  { codigo: 'IT', nombre: 'Italia', prefijo: '39' },
  { codigo: 'JP', nombre: 'Japón', prefijo: '81' },
  { codigo: 'MX', nombre: 'México', prefijo: '52' },
  { codigo: 'NI', nombre: 'Nicaragua', prefijo: '505' },
  { codigo: 'PA', nombre: 'Panamá', prefijo: '507' },
  { codigo: 'PY', nombre: 'Paraguay', prefijo: '595' },
  { codigo: 'NL', nombre: 'Países Bajos', prefijo: '31' },
  { codigo: 'PE', nombre: 'Perú', prefijo: '51' },
  { codigo: 'PT', nombre: 'Portugal', prefijo: '351' },
  { codigo: 'GB', nombre: 'Reino Unido', prefijo: '44' },
  { codigo: 'SE', nombre: 'Suecia', prefijo: '46' },
  { codigo: 'CH', nombre: 'Suiza', prefijo: '41' },
  { codigo: 'UY', nombre: 'Uruguay', prefijo: '598' },
  { codigo: 'VE', nombre: 'Venezuela', prefijo: '58' },
];

const PAIS_POR_DEFECTO = 'CL';

const buscarPais = (codigo) => PAISES.find((p) => p.codigo === codigo) ?? null;

// A qué país pertenece un número en formato internacional (solo dígitos).
// Prueba primero los prefijos de 3 dígitos, luego 2 y luego 1.
function paisDeNumero(digitos) {
  const texto = String(digitos ?? '').replace(/\D/g, '');
  for (const largo of [3, 2, 1]) {
    const pais = PAISES.find((p) => p.prefijo.length === largo && texto.startsWith(p.prefijo));
    if (pais) return pais;
  }
  return null;
}

module.exports = { PAISES, PAIS_POR_DEFECTO, buscarPais, paisDeNumero };
