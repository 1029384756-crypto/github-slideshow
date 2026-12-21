# Vista previa en el navegador

Una versión de la burbuja que corre en cualquier navegador, sin instalar nada, para ver y probar cómo se siente. Está publicada como página de Claude; esta carpeta es su código fuente.

## Qué es real y qué es simulado

| Real (los mismos archivos de la aplicación) | Simulado |
|---|---|
| La burbuja (incluido su logo) y el panel (`app/src/renderer/`) | Abrir WhatsApp: muestra el chat y el mensaje que se abriría |
| Qué sesiones salen, qué mensaje se arma, qué teléfonos valen (`app/src/lib/`) | Leer el calendario de Google: usa sesiones de ejemplo |
| | Guardar datos: viven solo mientras la página está abierta |
| | Arrastrar y aclararse: lo hace la página con marcos, en vez del sistema operativo |

## Cómo se arma

```bash
node vista-previa/generar.js    # crea vista-previa/dist/
```

`generar.js` copia la burbuja y el panel de la aplicación, y copia los módulos de `app/src/lib/` envueltos para que corran en el navegador, sin cambiar ni una línea. Lo propio de la vista previa está en `fuente/` (el historial, los comentarios y la exportación «Para Bruno» también se simulan ahí, en memoria; no se crea ningún archivo ni se abre WhatsApp):

- `index.html`, `previa.css`, `previa.js`: el «escritorio» donde flotan la burbuja y el panel. La página de la burbuja (`marco-burbuja.html`) la crea `generar.js` a partir de la real, `app/src/renderer/burbuja.html`, para que el logo no pueda quedar distinto.
- `api-burbuja.js`, `api-panel.js`: reemplazan lo que en la aplicación real hace `src/main.js`.

`dist/` no se guarda en git porque se regenera.
