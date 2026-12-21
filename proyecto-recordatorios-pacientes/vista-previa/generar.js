'use strict';

// Arma vista-previa/dist/: una versión de la aplicación que corre en el navegador,
// con los mismos archivos de la burbuja y del panel, y una simulación de WhatsApp
// y del calendario. Uso:  node vista-previa/generar.js
//
// Los módulos de app/src/lib son CommonJS (para Node). Aquí se copian envueltos
// en una función que les da `module` y `require`, sin cambiar una sola línea.

const fs = require('node:fs');
const path = require('node:path');

const app = path.join(__dirname, '..', 'app', 'src');
const dist = path.join(__dirname, 'dist');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'lib'), { recursive: true });
fs.mkdirSync(path.join(dist, 'renderer'), { recursive: true });

// En orden: cada módulo solo usa los anteriores.
for (const nombre of ['fechas', 'telefono', 'recordatorios', 'demo', 'estado', 'pacientes']) {
  const fuente = fs.readFileSync(path.join(app, 'lib', `${nombre}.js`), 'utf8');
  fs.writeFileSync(
    path.join(dist, 'lib', `${nombre}.js`),
    `// Copia de app/src/lib/${nombre}.js para el navegador. No editar: la crea generar.js.
(window.registro ??= {}).${nombre} = (() => {
'use strict';
const module = { exports: {} };
const require = (ruta) => window.registro[ruta.replace('./', '')];
${fuente}
return module.exports;
})();
`,
  );
}

for (const archivo of ['burbuja.css', 'burbuja.js', 'panel.css', 'panel.js']) {
  fs.copyFileSync(path.join(app, 'renderer', archivo), path.join(dist, 'renderer', archivo));
}
for (const archivo of fs.readdirSync(path.join(__dirname, 'fuente'))) {
  fs.copyFileSync(path.join(__dirname, 'fuente', archivo), path.join(dist, archivo));
}
console.log('Listo: vista-previa/dist/index.html');
