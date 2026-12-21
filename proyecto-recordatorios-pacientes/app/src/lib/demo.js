'use strict';

const { inicioDelDia, sumarDias } = require('./fechas');

// Datos de ejemplo para el modo demostración (cuando todavía no hay calendario
// conectado). Los números no existen: en este modo el botón abre WhatsApp sin
// destinatario, para que nunca le llegue nada a nadie.
const PACIENTES_DEMO = [
  { id: 'demo-1', nombre: 'Pepito Pérez', telefono: '56900000001', alias: [] },
  { id: 'demo-2', nombre: 'Camila González', telefono: '5491100000002', alias: [] },
  { id: 'demo-3', nombre: 'Matías Rojas', telefono: '59890000003', alias: [] },
  { id: 'demo-4', nombre: 'Sofía Díaz', telefono: '12025550004', alias: [] },
];

function sesionesDemo(ahora) {
  const dia = (n, h, m = 0) => {
    const d = sumarDias(inicioDelDia(ahora), n);
    d.setHours(h, m, 0, 0);
    return d;
  };
  const sesion = (clave, titulo, inicio) => ({
    id: `demo-${clave}`,
    title: titulo,
    start: inicio,
    end: new Date(inicio.getTime() + 3600000),
    allDay: false,
  });
  return [
    sesion('a', 'Pepito Pérez', dia(1, 10)),
    sesion('b', 'Camila González', dia(1, 11, 30)),
    sesion('c', 'Reunión del colegio', dia(1, 14)),
    sesion('d', 'Matías Rojas - online', dia(1, 17)),
    sesion('e', 'Sofía Díaz', dia(3, 9)),
    sesion('f', 'Pepito Pérez', dia(3, 10, 30)),
    sesion('g', 'Camila González', dia(5, 12)),
  ];
}

module.exports = { PACIENTES_DEMO, sesionesDemo };
