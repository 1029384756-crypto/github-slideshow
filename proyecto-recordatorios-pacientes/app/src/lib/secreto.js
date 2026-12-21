'use strict';

// La dirección secreta del calendario da acceso de lectura a todo el calendario,
// así que se guarda cifrada con el almacén seguro del sistema operativo
// (Credenciales de Windows, Llavero de macOS). Si el sistema no lo ofrece, se
// guarda tal cual y queda protegida solo por la cuenta de usuario del computador.

function cifrar(texto, almacenSeguro) {
  if (!texto) return '';
  if (almacenSeguro && almacenSeguro.isEncryptionAvailable()) {
    return 'enc:' + almacenSeguro.encryptString(texto).toString('base64');
  }
  return 'raw:' + texto;
}

function descifrar(valor, almacenSeguro) {
  if (!valor) return '';
  if (valor.startsWith('raw:')) return valor.slice(4);
  if (valor.startsWith('enc:') && almacenSeguro) {
    try {
      return almacenSeguro.decryptString(Buffer.from(valor.slice(4), 'base64'));
    } catch {
      return '';
    }
  }
  return '';
}

module.exports = { cifrar, descifrar };
