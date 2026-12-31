import { Prisma } from '@prisma/client';

export const importModules = {
  BIENVENIDA_CAMPO:{model:'Campo',module:'Campos',label:'Configuración inicial de campo'},
  LLUVIAS:{model:'RegistroPrecipitacion',module:'Clima',label:'Lluvias medidas'},TRABAJOS:{model:'ActividadMiembro',module:'Tareas',label:'Trabajos del equipo'},COSTOS_ESTIMADOS:{model:'CostoProductivo',module:'Finanzas',label:'Costos estimados'},COSTOS_REALES:{model:'CostoProductivo',module:'Finanzas',label:'Costos reales'},
  LOTES_GANADEROS:{model:'LoteGanadero',module:'Ganadería',label:'Lotes ganaderos'},PESAJES:{model:'RegistroPeso',module:'Ganadería',label:'Pesajes históricos'},PRENECES:{model:'Prenez',module:'Ganadería',label:'Preñeces'},CONTROLES_GANADEROS:{model:'RegistroLoteGanadero',module:'Ganadería',label:'Controles ganaderos históricos'},
  CAMPOS:{model:'Campo',module:'Campos',label:'Campos'},
  LOTES:{model:'Lote',module:'Campos',label:'Lotes agrícolas'},
  CAMPANIAS:{model:'Campania',module:'Siembras',label:'Campañas'},
  SIEMBRAS_HISTORICAS:{model:'Siembra',module:'Siembras',label:'Siembras históricas'},
  ANIMALES: { model: 'Animal', module: 'Ganadería', label: 'Animales' },
  MAQUINARIAS: { model: 'Maquinaria', module: 'Maquinarias', label: 'Maquinarias' },
  INSUMOS: { model: 'Insumo', module: 'Insumos', label: 'Insumos' },
  FINANZAS: { model: 'MovimientoFinanciero', module: 'Finanzas', label: 'Ingresos y gastos' },
  ORDENES: { model: 'RegistroOrdene', module: 'Ganadería', label: 'Ordeñes' },
  GALPONES: { model: 'GalponAvicola', module: 'Ganadería', label: 'Galpones' },
  REGISTROS_AVICOLAS: { model: 'RegistroAvicolaDiario', module: 'Ganadería', label: 'Producción avícola' },
  SIEMBRAS: { model: 'Siembra', module: 'Siembras', label: 'Siembras' },
  COSECHAS: { model: 'Cosecha', module: 'Siembras', label: 'Cosechas agrícolas' },
  APLICACIONES: { model: 'AplicacionInsumo', module: 'Insumos', label: 'Aplicaciones' },
  CULTIVOS_FRUTI: { model: 'CultivoFrutihorticola', module: 'Cultivos', label: 'Cultivos frutihortícolas' },
  COSECHAS_FRUTI: { model: 'CosechaFrutihorticola', module: 'Cultivos', label: 'Cosechas frutihortícolas' },
  CUADROS_YERBA: { model: 'CuadroYerba', module: 'Cultivos', label: 'Cuadros de yerba' },
  COSECHAS_YERBA: { model: 'CosechaYerba', module: 'Cultivos', label: 'Cosechas de yerba' },
  TAREAS: { model: 'TareaRural', module: 'Tareas', label: 'Tareas rurales' },
  MANTENIMIENTOS: { model: 'MantenimientoMaquinaria', module: 'Maquinarias', label: 'Mantenimientos' },
  GASTOS_MAQUINARIA: { model: 'GastoMaquinaria', module: 'Maquinarias', label: 'Gastos de maquinaria' },
  RELACION_CAMPO: { model: '', module: 'Campos', label: 'Preparación de campo' },
  RELACION_LOTE: { model: '', module: 'Campos', label: 'Preparación de lote' },
  RELACION_LOTE_GANADERO: { model: '', module: 'Ganadería', label: 'Preparación de lote ganadero' },
} as const;
export type ImportModule = keyof typeof importModules;
export function moduleKey(namespace: string): ImportModule | undefined {
  if (Object.prototype.hasOwnProperty.call(importModules, namespace)) return namespace as ImportModule;
  if (/^MANTENIMIENTOS_\d+$/.test(namespace)) return 'MANTENIMIENTOS';
  if (/^GASTOS_MAQUINARIA_\d+$/.test(namespace)) return 'GASTOS_MAQUINARIA';
  return undefined;
}
interface ModelDefinition { name: string; dbName?: string | null; fields: readonly { name: string; kind: string; type: string; relationFromFields?: readonly string[]; relationToFields?: readonly string[] }[] }
export const modelDefinitions: readonly ModelDefinition[] = Prisma.dmmf.datamodel.models;
export const delegateName = (model: string) => model.charAt(0).toLowerCase() + model.slice(1);
export const jsonValue = <Value>(value: Value): Value => JSON.parse(JSON.stringify(value));
export interface ImportRowSnapshot { modelo: string; id: number; datos: Record<string, unknown> }
export interface ImportManifest { version: 1; creados: ImportRowSnapshot[]; modificados: Array<{ modelo: string; id?: number }>; incompatible: boolean }

export function scalarSnapshot(model: string, row: Record<string, unknown>): Record<string, unknown> {
  const fields = modelDefinitions.find(item => item.name === model)!.fields.filter(field => field.kind !== 'object');
  return jsonValue(Object.fromEntries(fields.filter(field => row[field.name] !== undefined).map(field => [field.name, row[field.name]])));
}

export async function captureImport<Result>(tx: Prisma.TransactionClient, namespace: string, execute: (client: Prisma.TransactionClient) => Promise<Result>): Promise<{ result: Result; manifest: ImportManifest | null }> {
  const key = moduleKey(namespace);
  const expected = key ? importModules[key].model : '';
  if (!expected) return { result: await execute(tx), manifest: null };
  const manifest: ImportManifest = { version: 1, creados: [], modificados: [], incompatible: false };
  const models = new Map(modelDefinitions.map(model => [delegateName(model.name), model.name]));
  const client = new Proxy(tx, {
    get(target, property) {
      const model = models.get(String(property));
      const delegate = Reflect.get(target, property);
      if (!model) return typeof delegate === 'function' ? delegate.bind(target) : delegate;
      return new Proxy(delegate, {
        get(repository, operation) {
          const method = Reflect.get(repository, operation);
          if (typeof method !== 'function') return method;
          if (operation === 'create' || operation === 'createMany') return async (args: any) => {
            if (model !== expected || args.skipDuplicates || args.select) { manifest.incompatible = true; return method.call(repository, args); }
            const rows = operation === 'createMany' ? (Array.isArray(args.data) ? args.data : [args.data]) : [args.data];
            const results: any[] = [];
            for (const data of rows) {
              const created = await repository.create(operation === 'create' ? args : { data });
              if (!Number.isSafeInteger(created.id)) throw new Error('No se pudo registrar la trazabilidad de la importación.');
              manifest.creados.push({ modelo: model, id: created.id, datos: scalarSnapshot(model, created) });
              results.push(created);
            }
            return operation === 'createMany' ? { count: results.length } : results[0];
          };
          if (['update', 'updateMany', 'delete', 'deleteMany', 'upsert'].includes(String(operation))) return async (args: any) => {
            manifest.modificados.push({ modelo: model, id: args.where?.id });
            return method.call(repository, args);
          };
          return method.bind(repository);
        },
      });
    },
  });
  const result = await execute(client);
  return { result, manifest };
}
