'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validarNota, agregarNota, pendientes, marcarEnviadas, borrarPendiente,
  mensajeParaBruno, mensajeDeExportacion, notasEnTexto,
} = require('../src/lib/mejoras');

const dia = (n, h = 10) => new Date(2026, 0, n, h, 0, 0);

// Número inventado: el de verdad no está en el código (el repositorio es público).
const NUMERO = '56900000000';

test('sin el número de Bruno no se arma ningún enlace', () => {
  const lista = [];
  agregarNota(lista, 'Una nota cualquiera', dia(5));
  const m = mensajeParaBruno({ mejoras: lista, version: '0.2.0', numero: '', ahora: dia(12) });
  assert.equal(m.faltaNumero, true);
  assert.equal(m.enlace, '');
  assert.deepEqual(m.ids, []);
  assert.equal(mensajeParaBruno({ mejoras: lista, ahora: dia(12) }).enlace, '');
  assert.equal(mensajeDeExportacion({ conDatos: true, version: '0.2.0' }), '');
});

test('el código fuente no trae ningún número de teléfono de Bruno', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const carpeta = path.join(__dirname, '..', 'src');
  const revisar = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = path.join(dir, e.name);
    return e.isDirectory() ? revisar(ruta) : [ruta];
  });
  for (const archivo of revisar(carpeta)) {
    if (!/\.(js|html|css)$/.test(archivo)) continue;
    const texto = fs.readFileSync(archivo, 'utf8');
    // Un enlace wa.me solo puede llevar el número que viene de fuera (variable), nunca dígitos escritos a mano.
    assert.doesNotMatch(texto, /wa\.me\/\d{8,}/, `número escrito en ${path.relative(carpeta, archivo)}`);
  }
});

test('no guarda notas vacías ni larguísimas', () => {
  assert.equal(validarNota('   ').ok, false);
  assert.equal(validarNota('ok').ok, false);
  assert.equal(validarNota('x'.repeat(601)).ok, false);
  assert.deepEqual(validarNota('  Falla el botón \r\n de enviar  '), { ok: true, texto: 'Falla el botón \n de enviar' });
});

test('agregar guarda la nota como pendiente, con fecha', () => {
  const lista = [];
  const r = agregarNota(lista, 'Quisiera ver el nombre del paciente más grande', dia(5));
  assert.ok(r.ok);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].enviadoEn, null);
  assert.equal(new Date(lista[0].creadoEn).getTime(), dia(5).getTime());
  assert.equal(agregarNota(lista, '').ok, false);
  assert.equal(lista.length, 1);
});

test('marcar como enviadas conserva las notas y solo cambia las indicadas', () => {
  const lista = [];
  const a = agregarNota(lista, 'Primera nota', dia(5)).nota;
  agregarNota(lista, 'Segunda nota', dia(6));
  assert.equal(marcarEnviadas(lista, [a.id], dia(12)), 1);
  assert.equal(marcarEnviadas(lista, [a.id], dia(13)), 0, 'ya estaba enviada: no cambia la fecha');
  assert.equal(new Date(lista[0].enviadoEn).getTime(), dia(12).getTime());
  assert.deepEqual(pendientes(lista).map((n) => n.texto), ['Segunda nota']);
  assert.equal(lista.length, 2);
});

test('solo se pueden borrar las notas pendientes', () => {
  const lista = [];
  const a = agregarNota(lista, 'Se envió', dia(5)).nota;
  const b = agregarNota(lista, 'Pendiente', dia(6)).nota;
  marcarEnviadas(lista, [a.id]);
  assert.equal(borrarPendiente(lista, a.id), false);
  assert.equal(borrarPendiente(lista, b.id), true);
  assert.deepEqual(lista.map((n) => n.texto), ['Se envió']);
});

test('el mensaje de WhatsApp junta las pendientes, de la más antigua a la más nueva, y va al número de Bruno', () => {
  const lista = [];
  agregarNota(lista, 'Segunda: el aviso no aparece', dia(7));
  agregarNota(lista, 'Primera: quiero otro color', dia(5));
  const enviada = agregarNota(lista, 'Esta ya se mandó', dia(3)).nota;
  marcarEnviadas(lista, [enviada.id]);

  const m = mensajeParaBruno({ mejoras: lista, version: '0.1.0', numero: NUMERO, ahora: dia(12) });
  assert.ok(m.enlace.startsWith(`https://wa.me/${NUMERO}?text=`));
  const texto = decodeURIComponent(m.enlace.split('?text=')[1]);
  assert.equal(texto, m.texto);
  assert.match(texto, /^Hola Bruno, estas son mis notas sobre la aplicación \(versión 0\.1\.0\), 12\/01\/2026:/);
  assert.ok(texto.indexOf('Primera') < texto.indexOf('Segunda'));
  assert.match(texto, /1\. \(05\/01\) Primera: quiero otro color/);
  assert.match(texto, /2\. \(07\/01\) Segunda: el aviso no aparece/);
  assert.ok(!texto.includes('Esta ya se mandó'));
  assert.equal(m.ids.length, 2);
  assert.equal(m.quedan, 0);
});

test('sin notas pendientes no hay mensaje', () => {
  const m = mensajeParaBruno({ mejoras: [], version: '0.1.0', numero: NUMERO, ahora: dia(1) });
  assert.deepEqual([m.texto, m.ids, m.enlace], ['', [], '']);
});

test('si hay muchas notas, el enlace no se pasa del largo permitido y avisa cuántas quedan', () => {
  const lista = [];
  for (let i = 0; i < 40; i += 1) agregarNota(lista, `Nota ${i}: ${'está fallando la ñoña de la aplicación '.repeat(5)}`, dia(5, 8) );
  const m = mensajeParaBruno({ mejoras: lista, version: '0.1.0', numero: NUMERO, ahora: dia(12) });
  assert.ok(m.enlace.length <= 1800, `largo ${m.enlace.length}`);
  assert.ok(m.ids.length > 0 && m.ids.length < 40);
  assert.equal(m.quedan, 40 - m.ids.length);
  assert.match(m.texto, /Quedan \d+ notas más/);
  // Lo que se marca como enviado es exactamente lo que entró en el mensaje.
  for (const id of m.ids) assert.ok(lista.some((n) => n.id === id));
});

test('una nota que sola no cabe se manda cortada y queda anotado', () => {
  const lista = [];
  agregarNota(lista, 'ñ'.repeat(600), dia(5));
  const m = mensajeParaBruno({ mejoras: lista, version: '0.1.0', numero: NUMERO, ahora: dia(12) });
  assert.ok(m.enlace.length <= 1800, `largo ${m.enlace.length}`);
  assert.equal(m.ids.length, 1);
  assert.deepEqual(m.cortadas, m.ids);
  assert.ok(m.texto.includes('…'));
});

test('el mensaje que acompaña a la exportación avisa si lleva datos de pacientes', () => {
  const con = decodeURIComponent(mensajeDeExportacion({ conDatos: true, version: '0.1.0', numero: NUMERO }).split('?text=')[1]);
  const sin = decodeURIComponent(mensajeDeExportacion({ conDatos: false, version: '0.1.0', numero: NUMERO }).split('?text=')[1]);
  assert.match(con, /CON datos de pacientes/);
  assert.match(sin, /sin datos de pacientes/);
  assert.ok(mensajeDeExportacion({ conDatos: false, version: '', numero: NUMERO }).startsWith(`https://wa.me/${NUMERO}?text=`));
});

test('las notas en texto muestran fecha y si ya se enviaron', () => {
  const lista = [];
  const a = agregarNota(lista, 'Una cosa', dia(5)).nota;
  agregarNota(lista, 'Otra cosa', dia(8));
  marcarEnviadas(lista, [a.id], dia(9));
  const t = notasEnTexto(lista);
  assert.match(t, /\[05\/01\/2026 · enviada el 09\/01\/2026\]\nUna cosa/);
  assert.match(t, /\[08\/01\/2026 · pendiente de enviar\]\nOtra cosa/);
  assert.equal(notasEnTexto([]), 'Todavía no hay notas.\n');
});
