import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/importAttempt.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { importAttempt } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('reintentar usa la misma clave; cambiar los datos genera otra', async () => {
  const first = await importAttempt(null, { animales: [{ nombre: 'Vaca' }] });
  assert.equal(await importAttempt(first, { animales: [{ nombre: 'Vaca' }] }), first);
  assert.notEqual((await importAttempt(first, { animales: [{ nombre: 'Toro' }] })).key, first.key);
});

test('recupera la clave en la sesión sin guardar el contenido de la planilla', async () => {
  const entries = new Map();
  const storage = { getItem: key => entries.get(key), setItem: (key, value) => entries.set(key, value) };
  const payload = { animales: [{ nombre: 'Dato privado' }] };
  const first = await importAttempt(null, payload, storage);
  assert.equal((await importAttempt(null, payload, storage)).key, first.key);
  assert.equal(entries.size, 1);
  assert.match([...entries.keys()][0], /^agromanager-import-[a-f0-9]{64}$/);
  assert.equal([...entries.values()][0], first.key);
});

test('continúa de forma segura cuando el navegador bloquea sessionStorage', async () => {
  const storage = { getItem() { throw new Error('Blocked'); }, setItem() { throw new Error('Blocked'); } };
  assert.match((await importAttempt(null, {}, storage)).key, /^[a-f0-9-]{36}$/);
});

test('los pilotos bloquean ediciones y conservan la solicitud cuando la respuesta es incierta', async () => {
  for (const path of ['ganado/GanadoImportModal.tsx', 'maquinarias/MaquinariasImportModal.tsx']) {
    const modal = await readFile(new URL('../src/pages/' + path, import.meta.url), 'utf8');
    assert.match(modal, /lastRequest\.current/);
    assert.match(modal, /Reintentar confirmación original/);
    assert.match(modal, /fieldset disabled=\{\w+\|\|uncertain\}/);
    assert.match(modal, /idempotencyKey:request.key/);
    assert.match(modal, /confirmarCoincidencias:request.confirmed/);
  }
});
