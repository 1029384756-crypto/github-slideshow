'use strict';

const { buscarPais, paisDeNumero } = require('./paises');

// Convierte lo que escribe una persona en el formato que pide wa.me:
// solo dígitos, con código de país, sin "+" ni ceros iniciales.
//
// `pais` es el país elegido para ese paciente (por ejemplo 'CL'). Si el número se
// escribe con "+" o "00" ya trae su propio país y `pais` no se usa.
//
//   "+56 9 1234 5678"        -> 56912345678
//   "0034 612 345 678"       -> 34612345678
//   "9 1234 5678" (pais CL)  -> 56912345678
//   "099 123 456" (pais UY)  -> 59899123456 (se quita el 0 inicial)
function normalizarTelefono(entrada, pais = '') {
  const crudo = String(entrada ?? '').trim();
  if (!crudo) return { ok: false, error: 'Escribe el número de WhatsApp.' };

  let digitos = crudo.replace(/\D/g, '');
  const internacional = crudo.startsWith('+') || crudo.startsWith('00');
  if (crudo.startsWith('00')) digitos = digitos.slice(2);

  if (!internacional) {
    const elegido = buscarPais(pais);
    if (!elegido) {
      return {
        ok: false,
        error: 'Elige el país del paciente, o escribe el número completo con «+», por ejemplo +56 9 1234 5678.',
      };
    }
    digitos = elegido.prefijo + digitos.replace(/^0+/, '');
  }

  if (digitos.startsWith('54')) {
    const argentino = ajustarArgentina(digitos);
    if (!argentino.ok) return argentino;
    digitos = argentino.digitos;
  }

  if (digitos.length < 8 || digitos.length > 15) {
    return {
      ok: false,
      error: 'El número no parece válido. Revisa que tenga todos los dígitos.',
    };
  }
  return { ok: true, digitos, formato: '+' + digitos, pais: paisDeNumero(digitos)?.codigo ?? '' };
}

// WhatsApp identifica los celulares argentinos como 54 + 9 + código de área + número
// (10 dígitos sin el 0 del área ni el 15). Si falta el 9, se agrega.
function ajustarArgentina(digitos) {
  const resto = digitos.slice(2);
  const sinNueve = resto.startsWith('9') && resto.length === 11 ? resto.slice(1) : resto;
  if (sinNueve.length !== 10) {
    return {
      ok: false,
      error:
        'Los celulares de Argentina llevan 10 dígitos: código de área y número, sin el 0 ni el 15. Por ejemplo 11 2345 6789.',
    };
  }
  return { ok: true, digitos: `549${sinNueve}` };
}

// Enlace que abre WhatsApp con el chat del paciente y el texto ya escrito.
// Sin teléfono abre WhatsApp para elegir contacto (se usa en el modo demostración).
function construirEnlaceWhatsApp(digitos, texto) {
  const destino = digitos ? String(digitos).replace(/\D/g, '') : '';
  return `https://wa.me/${destino}?text=${encodeURIComponent(texto)}`;
}

module.exports = { normalizarTelefono, construirEnlaceWhatsApp };
