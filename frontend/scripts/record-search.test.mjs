import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(
  new URL('../src/lib/recordSearch.ts', import.meta.url),
  'utf8',
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
  },
});
const { filterRecords, matchesRecord, searchFields } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);

test('búsqueda: combina palabras, ignora tildes y encuentra campos en relaciones', () => {
  const campaigns = [
    {
      id: 81,
      nombre: 'Campaña 2026/2027',
      siembras: [
        {
          lote: { nombre: 'Norte', campo: { nombre: 'El Ñandú' } },
          tipoCultivo: { nombre: 'Maíz' },
        },
      ],
    },
  ];
  for (const query of ['MAIZ nandu', 'campana norte', '#81', '2026/2027'])
    assert.equal(
      filterRecords(campaigns, query, searchFields.campanias).length,
      1,
    );
  assert.equal(
    filterRecords(campaigns, 'maíz sur', searchFields.campanias).length,
    0,
  );
});

test('búsqueda: acepta números y fechas visibles y trata símbolos como texto', () => {
  const record = {
    id: 0,
    nombre: 'Vaca [7]',
    fecha: '2026-12-28T12:00:00.000Z',
    turno: 'MANANA',
  };
  for (const query of ['0', '#0', '28/12/2026', '[7]', 'mañana'])
    assert.equal(
      matchesRecord(record, query, ['id', 'nombre', 'fecha', 'turno']),
      true,
    );
  assert.equal(matchesRecord(record, '.*', ['nombre']), false);
  assert.equal(matchesRecord({ id: Infinity }, 'infinity', ['id']), false);
  assert.equal(matchesRecord({ id: 181 }, '#81', ['id']), false);
  assert.equal(matchesRecord({ monto: 55000 }, '55.000', ['monto']), true);
});

test('búsqueda: trabaja sobre el listado completo antes de paginar y no lo modifica', () => {
  const records = Object.freeze(
    Array.from({ length: 35 }, (_, i) =>
      Object.freeze({
        id: i + 1,
        nombre: i === 32 ? 'Pancha' : `Animal ${i + 1}`,
      }),
    ),
  );
  const results = filterRecords(records, 'Pancha', searchFields.animales);
  assert.equal(results.slice(0, 10)[0].id, 33);
  assert.equal(records.length, 35);
  assert.equal(filterRecords(records, '   ', searchFields.animales).length, 35);
});

test('búsqueda: tolera datos opcionales y consulta únicamente las propiedades indicadas', () => {
  assert.deepEqual(filterRecords(undefined, 'algo', ['nombre']), []);
  assert.equal(
    matchesRecord(
      { nombre: null, fotoUrl: 'secreto', campo: null },
      'secreto',
      ['nombre', 'campo.nombre'],
    ),
    false,
  );
  assert.equal(
    matchesRecord({ campo: { nombre: 'Sur' } }, 'sur', ['campo.nombre']),
    true,
  );
  assert.equal(
    matchesRecord(Object.create({ nombre: 'heredado' }), 'heredado', [
      'nombre',
    ]),
    false,
  );
});
