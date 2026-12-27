import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

async function loadTypeScript(file) {
  const source = await readFile(new URL(file, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

const earth = await loadTypeScript('../src/lib/googleEarth.ts');
const { getSectionGuide } = await loadTypeScript('../src/config/sectionGuides.ts');
const { mobileDestinations } = await loadTypeScript('../src/config/mobileNavigation.ts');

test('accesos móviles: respeta los módulos activos del miembro', () => {
  assert.deepEqual(mobileDestinations(3, false, ['Campos']).map((item) => item.to), ['/org/3/campos']);
  assert.deepEqual(mobileDestinations(3, false, []), []);
  assert.deepEqual(mobileDestinations(3, true, []).map((item) => item.label), ['Inicio', 'Campos', 'Tareas']);
  assert.deepEqual(mobileDestinations(NaN, true, []), []);
  assert.deepEqual(mobileDestinations(0, true, []), []);
  assert.deepEqual(mobileDestinations(1.5, true, []), []);
});

test('coordenadas: acepta cero, límites y valores numéricos recibidos como texto', () => {
  assert.deepEqual(earth.getCoordinates(0, 0), { latitud: 0, longitud: 0 });
  assert.deepEqual(earth.getCoordinates('-34.6037', '-58.3816'), { latitud: -34.6037, longitud: -58.3816 });
  assert.deepEqual(earth.getCoordinates(-90, 180), { latitud: -90, longitud: 180 });
});

test('coordenadas: rechaza valores vacíos, parciales o fuera de rango', () => {
  for (const pair of [[null, -60], ['', -60], [false, -60], [undefined, -60], [NaN, -60], [Infinity, 0], [-91, 0], [0, 181], [12, 'norte']]) {
    assert.equal(earth.getCoordinates(...pair), null);
  }
});

test('pegado desde Earth: conserva el orden latitud-longitud y los signos', () => {
  for (const text of ['-34.6, -58.4', ' -34.6 -58.4 ', '−34.6;−58.4']) {
    assert.deepEqual(earth.parseCoordinatePair(text), { latitud: -34.6, longitud: -58.4 });
  }
  for (const text of ['', '-34.6', '-34.6 -58.4 8', '34S 58W', '-34,6,-58,4', '90.1, 0', 'x-34.6, -58.4']) {
    assert.equal(earth.parseCoordinatePair(text), null);
  }
});

test('KML: exporta longitud-latitud, escapa el nombre y no inventa límites', () => {
  const kml = earth.createCampoKml({ nombre: 'Ñandú & <Sur> "1"', ubicacion: 'Santa Fe & Entre Ríos', hectareas: 42.5, latitud: -31.6, longitud: -60.7 });
  assert.match(kml, /<coordinates>-60\.7,-31\.6,0<\/coordinates>/);
  assert.match(kml, /Ñandú &amp; &lt;Sur&gt; &quot;1&quot;/);
  assert.match(kml, /Santa Fe &amp; Entre Ríos/);
  assert.doesNotMatch(kml, /<Polygon>|<script>/);
  assert.throws(() => earth.createCampoKml({ nombre: 'Sin ubicación', hectareas: 5 }), /ubicación válida/);
});

test('enlaces y descargas: limita el destino a Earth y genera nombres seguros', () => {
  const url = new URL(earth.googleEarthUrl({ latitud: -31.6, longitud: -60.7 }));
  assert.equal(url.origin, 'https://earth.google.com');
  assert.match(decodeURIComponent(url.pathname), /-31\.6, -60\.7/);
  assert.equal(earth.campoKmlFilename('../../Ñandú & Sur'), 'nandu-sur-agromanager.kml');
  assert.equal(earth.campoKmlFilename('🌱'), 'campo-agromanager.kml');
  assert.throws(() => earth.googleEarthUrl({ latitud: NaN, longitud: 0 }));
});

test('guías: cubren todos los módulos principales con tres pasos y consejos', () => {
  const sections = ['dashboard', 'campos', 'cultivos', 'siembras', 'insumos', 'ganado', 'tareas', 'maquinarias', 'finanzas', 'campanias', 'rentabilidad', 'produccion', 'reportes', 'clima', 'calculos', 'miembros', 'frutihorticultura', 'yerba', 'tambo', 'avicola', 'atencion', 'alertas'];
  for (const section of sections) {
    const guide = getSectionGuide(`/org/23/${section}`);
    assert.ok(guide?.purpose, `Falta guía en ${section}`);
    assert.equal(guide.steps.length, 3);
    assert.ok(guide.steps.every(([title, description]) => title.length > 0 && description.length > 0));
    assert.ok(guide.tip);
  }
  assert.equal(getSectionGuide('/org/23/campos/7').title, 'Detalle del campo');
  assert.equal(getSectionGuide('/org/23/campos/7/lotes/2').title, 'Detalle del lote');
  assert.equal(getSectionGuide('/org/23/calculos/siembra').title, 'Calculadoras');
  for (const route of ['/perfil', '/novedades', '/empresas', '/empresas/3/finanzas', '/admin/empresas', '/org/23/roles']) assert.ok(getSectionGuide(route));
  assert.equal(getSectionGuide('/login'), undefined);
});
