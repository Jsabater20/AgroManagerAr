import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = fileURLToPath(new URL('../dist/', import.meta.url));
const manifest = JSON.parse(await readFile(resolve(directory, '.vite/manifest.json'), 'utf8'));
const chunks = Object.values(manifest).filter(chunk => chunk.file.endsWith('.js'));
const sizes = await Promise.all(chunks.map(async chunk => ({ file: chunk.file, bytes: (await stat(resolve(directory,chunk.file))).size })));
assert.ok(sizes.length > 0, 'No se encontraron chunks JavaScript.');
const oversized = sizes.filter(chunk => chunk.bytes > 500000);
assert.equal(oversized.length, 0, 'Chunks de más de 500 kB: '+oversized.map(chunk=>chunk.file+' ('+chunk.bytes+')').join(', '));
for (const chunk of Object.values(manifest)) {
  for (const key of [...(chunk.imports ?? []), ...(chunk.dynamicImports ?? [])]) assert.ok(manifest[key], 'Referencia ausente del manifest: '+key);
  await stat(resolve(directory,chunk.file));
}
const entry = manifest['index.html'];
assert.ok(entry?.isEntry, 'Falta la entrada principal.');
const visited = new Set();
function visit(key) {
  if (visited.has(key)) return;
  visited.add(key);
  for (const dependency of manifest[key].imports ?? []) visit(dependency);
}
visit('index.html');
for (const key of visited) assert.ok(!/xlsx|html2canvas|CampoGeometryMap|DashboardPage/.test(manifest[key].file), 'Una dependencia pesada se cargó anticipadamente: '+manifest[key].file);
console.log('Bundle verificado: '+sizes.length+' chunks JS, máximo '+Math.max(...sizes.map(chunk=>chunk.bytes))+' bytes; rutas y referencias válidas.');
