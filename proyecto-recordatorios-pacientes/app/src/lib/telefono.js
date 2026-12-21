'use strict';

// Convierte lo que escribe una persona en el formato que pide wa.me:
// solo dígitos, con código de país, sin "+" ni ceros iniciales.
//
//   "+56 9 1234 5678"            -> 56912345678
//   "0034 612 345 678"           -> 34612345678
//   "9 1234 5678" (código "56")  -> 56912345678
function normalizarTelefono(entrada, codigoPaisPorDefecto = '') {
  const crudo = String(entrada ?? '').trim();
  if (!crudo) return { ok: false, error: 'Escribe el número de WhatsApp.' };

  let digitos = crudo.replace(/\D/g, '');
  const internacional = crudo.startsWith('+') || crudo.startsWith('00');
  if (crudo.startsWith('00')) digitos = digitos.slice(2);

  if (!internacional) {
    const codigo = String(codigoPaisPorDefecto ?? '').replace(/\D/g, '');
    if (!codigo) {
      return {
        ok: false,
        error: 'Escribe el número con el código de país, por ejemplo +56 9 1234 5678.',
      };
    }
    digitos = codigo + digitos.replace(/^0+/, '');
  }

  if (digitos.length < 8 || digitos.length > 15) {
    return {
      ok: false,
      error: 'El número no parece válido. Revisa que tenga el código de país y todos los dígitos.',
    };
  }
  return { ok: true, digitos, formato: '+' + digitos };
}

// Enlace que abre WhatsApp con el chat del paciente y el texto ya escrito.
// Sin teléfono abre WhatsApp para elegir contacto (se usa en el modo demostración).
function construirEnlaceWhatsApp(digitos, texto) {
  const destino = digitos ? String(digitos).replace(/\D/g, '') : '';
  return `https://wa.me/${destino}?text=${encodeURIComponent(texto)}`;
}

module.exports = { normalizarTelefono, construirEnlaceWhatsApp };
