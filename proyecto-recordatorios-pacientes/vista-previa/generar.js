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
for (const nombre of ['fechas', 'paises', 'telefono', 'recordatorios', 'demo', 'contacto', 'mejoras', 'estado', 'pacientes']) {
  const fuente = fs.readFileSync(path.join(app, 'lib', `${nombre}.js`), 'utf8');
  fs.writeFileSync(
    path.join(dist, 'lib', `${nombre}.js`),
    `// Copia de app/src/lib/${nombre}.js para el navegador. No editar: la crea generar.js.
(window.registro ??= {}).${nombre} = (() => {
'use strict';
const module = { exports: {} };
const require = (ruta) => (ruta === 'node:crypto' ? window.crypto : window.registro[ruta.replace('./', '')]);
${fuente}
return module.exports;
})();
`,
  );
}

for (const archivo of ['burbuja.css', 'burbuja.js', 'panel.css', 'panel.js']) {
  fs.copyFileSync(path.join(app, 'renderer', archivo), path.join(dist, 'renderer', archivo));
}
// Las letras de la aplicación (Josefin Sans y Lora), con sus licencias.
fs.cpSync(path.join(app, 'renderer', 'fuentes'), path.join(dist, 'renderer', 'fuentes'), { recursive: true });
for (const archivo of fs.readdirSync(path.join(__dirname, 'fuente'))) {
  fs.copyFileSync(path.join(__dirname, 'fuente', archivo), path.join(dist, archivo));
}

// La página de la burbuja es la de la aplicación, tal cual, solo con las rutas de la vista previa
// y el puente simulado (api-burbuja.js) en lugar del real (preload.js). Así el logo no puede
// quedar distinto del de la aplicación.
const reemplazar = (texto, de, a) => {
  if (!texto.includes(de)) throw new Error(`burbuja.html cambió: no encuentro ${de}`);
  return texto.replace(de, a);
};
let burbuja = fs.readFileSync(path.join(app, 'renderer', 'burbuja.html'), 'utf8');
burbuja = burbuja.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, ''); // la página que la contiene ya fija sus reglas
burbuja = reemplazar(burbuja, 'href="burbuja.css"', 'href="renderer/burbuja.css"');
burbuja = reemplazar(burbuja, '<script src="burbuja.js"></script>', '<script src="api-burbuja.js"></script>\n  <script src="renderer/burbuja.js"></script>');
fs.writeFileSync(path.join(dist, 'marco-burbuja.html'), burbuja);
console.log('Listo: vista-previa/dist/index.html');
