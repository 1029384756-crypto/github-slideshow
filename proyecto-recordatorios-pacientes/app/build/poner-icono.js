'use strict';

// Se ejecuta al empaquetar para Windows: le pone al .exe el logo de la burbuja y su
// nombre (si no, el acceso directo y la lista de programas mostrarían el logo y el
// nombre de Electron). Usa la librería `resedit`, que edita el .exe sin necesitar
// Windows ni Wine, así el instalador se puede armar desde cualquier sistema.

const fs = require('node:fs');
const path = require('node:path');

exports.default = async function ponerIcono(contexto) {
  if (contexto.electronPlatformName !== 'win32') return;

  const modulo = await import('resedit');
  const ResEdit = modulo.default ?? modulo;
  const { productFilename, productName, version } = contexto.packager.appInfo;
  const ruta = path.join(contexto.appOutDir, `${productFilename}.exe`);

  const ejecutable = ResEdit.NtExecutable.from(fs.readFileSync(ruta));
  const recursos = ResEdit.NtExecutableResource.from(ejecutable);

  // Logo: reemplaza los íconos que trae Electron.
  const icono = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(contexto.packager.projectDir, 'build', 'icon.ico')));
  const datos = icono.icons.map((i) => i.data);
  const grupos = ResEdit.Resource.IconGroupEntry.fromEntries(recursos.entries);
  const destinos = grupos.length ? grupos.map((g) => ({ id: g.id, lang: g.lang })) : [{ id: 1, lang: 1033 }];
  for (const { id, lang } of destinos) {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(recursos.entries, id, lang, datos);
  }

  // Nombre y versión que Windows muestra en «Aplicaciones de inicio» y en el Administrador de tareas.
  const [info] = ResEdit.Resource.VersionInfo.fromEntries(recursos.entries);
  const partes = String(version).split('.').map((n) => Number.parseInt(n, 10) || 0);
  const idiomas = info.getAllLanguagesForStringValues();
  for (const idioma of idiomas.length ? idiomas : [{ lang: 1033, codepage: 1200 }]) {
    info.setStringValues(idioma, {
      FileDescription: productName,
      ProductName: productName,
      CompanyName: productName,
      InternalName: productName,
      OriginalFilename: `${productFilename}.exe`,
      LegalCopyright: productName,
      FileVersion: version,
      ProductVersion: version,
    });
    info.setFileVersion(partes[0] ?? 0, partes[1] ?? 0, partes[2] ?? 0, 0, idioma.lang);
    info.setProductVersion(partes[0] ?? 0, partes[1] ?? 0, partes[2] ?? 0, 0, idioma.lang);
  }
  info.outputToResourceEntries(recursos.entries);

  recursos.outputResource(ejecutable);
  fs.writeFileSync(ruta, Buffer.from(ejecutable.generate()));
};
