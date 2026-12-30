import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

for(const path of ['../src/lib/animalIdentity.ts','../../mobile/src/lib/animalIdentity.ts','../../backend/src/ganado/animal-identity.ts']){
  const source=await readFile(new URL(path,import.meta.url),'utf8');
  const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
  const {hasAnimalIdentity,animalLabel}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
  test('nombre o caravana se comportan igual en '+path,()=>{
    assert.equal(hasAnimalIdentity({nombre:'Nuevo'}),true);
    assert.equal(hasAnimalIdentity({caravana:'0001'}),true);
    assert.equal(hasAnimalIdentity({nombre:null,caravana:null}),false);
    assert.equal(hasAnimalIdentity({nombre:' ',caravana:'\t'}),false);
    assert.equal(animalLabel({caravana:'0001',nombre:null}),'Caravana 0001');
    assert.equal(animalLabel({nombre:'Ternero nuevo',caravana:null}),'Ternero nuevo');
    assert.equal(animalLabel({caravana:'0001',nombre:'Luna'}),'Caravana 0001 · Luna');
  });
}
test('la edición de identidad está conectada y el importador permite vaciar nombre o caravana individualmente',async()=>{
  const page=await readFile(new URL('../src/pages/ganado/GanadoPage.tsx',import.meta.url),'utf8');
  assert.match(page,/Editar identificación/);assert.match(page,/ganadoApi.update\(id, identity\)/);assert.match(page,/required=\{!form.caravana\?\.trim\(\)\}/);
  const modal=await readFile(new URL('../src/pages/ganado/GanadoImportModal.tsx',import.meta.url),'utf8');
  assert.match(modal,/hasAnimalIdentity\(row\)/);assert.match(modal,/optional:\['nombre','caravana'/);assert.doesNotMatch(modal,/if \(!row.nombre\) result.push/);
});
test('la migración permite nombres vacíos sin borrar datos y protege nuevas escrituras',async()=>{
  const migration=await readFile(new URL('../../backend/prisma/migrations/20261230020000_optional_animal_name/migration.sql',import.meta.url),'utf8');
  assert.match(migration,/DROP NOT NULL/);assert.match(migration,/ADD CONSTRAINT/);assert.match(migration,/NOT VALID/);assert.match(migration,/COMMIT/);
  assert.doesNotMatch(migration,/DELETE FROM|DROP TABLE|TRUNCATE|UPDATE "Animal"/);
});
