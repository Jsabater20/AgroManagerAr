import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

async function moduleUrl(url) {
  const source = await readFile(url, 'utf8');
  let { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
  for (const match of [...outputText.matchAll(/from\s+(['"])(\.[^'"]+)\1/g)]) {
    const dependency = await moduleUrl(new URL(match[2] + '.ts', url));
    outputText = outputText.replace(match[0], `from '${dependency}'`);
  }
  return `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`;
}
async function loadTypeScript(file) {
  return import(await moduleUrl(new URL(file, import.meta.url)));
}

const earth = await loadTypeScript('../src/lib/googleEarth.ts');
const { getSectionGuide } = await loadTypeScript('../src/config/sectionGuides.ts');
const { mobileDestinations } = await loadTypeScript('../src/config/mobileNavigation.ts');
const geometry = await loadTypeScript('../src/lib/campoGeometry.ts');
const {ultimoDiaDeRegistro}=await loadTypeScript('../src/lib/promociones.ts');

test('promoción: muestra el último día argentino permitido, no el cierre exclusivo del día siguiente',()=>{
  assert.equal(ultimoDiaDeRegistro('2027-02-01T03:00:00.000Z'),'31 de enero de 2027');
  assert.equal(ultimoDiaDeRegistro('2027-01-01T03:00:00.000Z'),'31 de diciembre de 2026');
});

test('contornos: cierra el polígono, estima superficie y rechaza lados cruzados', () => {
  const polygon = geometry.polygonFromVertices([[0, 0], [0.01, 0], [0.01, 0.01], [0, 0.01]]);
  assert.equal(geometry.isCampoGeometry(polygon), true);
  assert.deepEqual(polygon.coordinates[0].at(-1), [0, 0]);
  assert.ok(Math.abs(geometry.geometryHectares(polygon) - 123.64) < 1);
  assert.throws(() => geometry.polygonFromVertices([[0, 0], [1, 1], [0, 1], [1, 0]]));
  assert.equal(geometry.isCampoGeometry({ type: 'Point', coordinates: [181, 0] }), false);
  assert.equal(geometry.isCampoGeometry({ type: 'Polygon', coordinates: [] }), false);
});

test('KML: conserva contornos con huecos y varios polígonos al exportar', () => {
  const outer = [[0, 0], [0.02, 0], [0.02, 0.02], [0, 0.02], [0, 0]];
  const hole = [[0.005, 0.005], [0.015, 0.005], [0.015, 0.015], [0.005, 0.015], [0.005, 0.005]];
  const shape = { type: 'MultiPolygon', coordinates: [[outer, hole], [outer]] };
  assert.ok(geometry.isCampoGeometry(shape));
  const xml = earth.createCampoKml({ nombre: 'Campo', hectareas: 123, geometria: shape });
  assert.equal((xml.match(/<Polygon>/g) ?? []).length, 2);
  assert.match(xml, /<innerBoundaryIs>/);
  assert.match(xml, /<MultiGeometry>/);
  assert.doesNotMatch(xml, /<Point>/);
  assert.ok(geometry.geometryHectares({ type: 'Polygon', coordinates: [outer, hole] }) < geometry.geometryHectares({ type: 'Polygon', coordinates: [outer] }));
});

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

test('guías: todas las rutas de gestión tienen instrucciones propias', async () => {
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const routes = [...app.matchAll(/<Route path="([^"]+)"/g)].map(match => match[1]).filter(route => /^\/(org\/|empresas(?:\/|$)|admin(?:\/|$)|empresa\/estado$|perfil$|novedades$|demo\/empresa\/recorrido$)/.test(route));
  assert.ok(routes.length >= 50, 'No se encontraron todas las rutas de gestión');
  for (const route of routes) {
    const guide = getSectionGuide(route.replace(/:[A-Za-z]+/g, '23'));
    assert.ok(guide?.purpose, 'Falta guía para ' + route);
    assert.ok(guide.tasks.length > 0, 'Faltan acciones en ' + route);
    assert.equal(new Set(guide.tasks.map(task => task.title)).size, guide.tasks.length);
    for (const task of guide.tasks) {
      assert.ok(task.steps.length >= 3 && task.steps.every(step => step.trim().length > 0));
      if (task.example) assert.ok(['campo','lote','siembra'].includes(task.example));
    }
  }
  assert.equal(getSectionGuide('/org/23/campos/7').id, 'campo');
  assert.equal(getSectionGuide('/org/23/campos/7/lotes/2').id, 'lote');
  assert.equal(getSectionGuide('/org/23/calculos/siembra').id, 'calculo-siembra');
  assert.equal(getSectionGuide('/org/23/miembros/invitar').id, 'invitar');
  assert.equal(getSectionGuide('/org/23/miembros/administracion').id, 'personal');
  assert.equal(getSectionGuide('/empresas/3/finanzas').id, 'empresa-finanzas');
  assert.equal(getSectionGuide('/admin/empresas').id, 'admin-empresas');
  for (const route of ['/login', '/', '/para-empresas', '/org/23/no-existe']) assert.equal(getSectionGuide(route), undefined);
});
