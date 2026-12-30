export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR')
    .replace(/[_#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function valuesAtPath(record: unknown, path: readonly string[]): string[] {
  if (Array.isArray(record))
    return record.flatMap((item) => valuesAtPath(item, path));
  if (path.length) {
    if (
      !record ||
      typeof record !== 'object' ||
      !Object.hasOwn(record, path[0])
    )
      return [];
    return valuesAtPath(
      (record as Record<string, unknown>)[path[0]],
      path.slice(1),
    );
  }
  if (typeof record === 'number')
    return Number.isFinite(record)
      ? [String(record), record.toLocaleString('es-AR')]
      : [];
  if (typeof record !== 'string') return [];
  const date = record.match(/^(\d{4})-(\d{2})-(\d{2})(?:T|$)/);
  if (date) return [record, `${date[3]}/${date[2]}/${date[1]}`];
  return /^[+-]?\d+(?:\.\d+)?$/.test(record) && Number.isFinite(Number(record))
    ? [record, Number(record).toLocaleString('es-AR')]
    : [record];
}

export function matchesRecord(
  record: unknown,
  query: string,
  paths: readonly string[],
): boolean {
  const exactId = query.trim().match(/^#(\d+)$/);
  if (exactId)
    return (
      paths.includes('id') &&
      valuesAtPath(record, ['id']).includes(String(Number(exactId[1])))
    );
  const tokens = normalizeSearch(query).split(' ').filter(Boolean);
  if (!tokens.length) return true;
  const values = paths
    .flatMap((path) => valuesAtPath(record, path.split('.')))
    .map(normalizeSearch);
  return tokens.every((token) => values.some((value) => value.includes(token)));
}

export function filterRecords<T>(
  records: readonly T[] | null | undefined,
  query: string,
  paths: readonly string[],
): T[] {
  return (records ?? []).filter((record) =>
    matchesRecord(record, query, paths),
  );
}

export const searchFields = {
  animales: [
    'id',
    'nombre',
    'caravana',
    'especie',
    'sexo',
    'categoria',
    'loteGanaderoId',
    'loteGanadero.nombre',
    'observaciones',
  ],
  rodeos: ['id', 'nombre', 'sistema', 'estado', 'ubicacion', 'observaciones'],
  campos: [
    'id',
    'nombre',
    'ubicacion',
    'provincia',
    'localidad',
    'propietario',
    'lotes.id',
    'lotes.nombre',
  ],
  lotes: ['id', 'nombre'],
  siembras: [
    'id',
    'tipoCultivo.nombre',
    'lote.id',
    'lote.nombre',
    'lote.campo.id',
    'lote.campo.nombre',
    'campania.nombre',
    'fechaSiembra',
    'estado',
    'observaciones',
  ],
  campanias: [
    'id',
    'nombre',
    'descripcion',
    'fechaInicio',
    'fechaFin',
    'siembras.tipoCultivo.nombre',
    'siembras.lote.nombre',
    'siembras.lote.campo.id',
    'siembras.lote.campo.nombre',
  ],
  cultivos: ['id', 'nombre', 'descripcion'],
  insumos: ['id', 'nombre', 'tipo', 'unidad', 'descripcion'],
  maquinarias: [
    'id',
    'nombre',
    'tipo',
    'marca',
    'modelo',
    'patente',
    'estado',
    'campoId',
    'campo.nombre',
  ],
  tareas: [
    'id',
    'titulo',
    'descripcion',
    'tipo',
    'estado',
    'prioridad',
    'campoId',
    'campo.nombre',
    'fechaProgramada',
  ],
  finanzas: [
    'id',
    'concepto',
    'descripcion',
    'tipo',
    'categoria',
    'fecha',
    'monto',
    'campo.nombre',
    'campania.nombre',
  ],
  frutihorticultura: [
    'id',
    'nombre',
    'especie',
    'variedad',
    'estado',
    'sistema',
    'campo.id',
    'campo.nombre',
    'lote.nombre',
    'fechaInicio',
  ],
  ordeñes: [
    'id',
    'fecha',
    'turno',
    'animal.id',
    'animal.nombre',
    'animal.caravana',
    'observaciones',
    'usuario.nombre',
    'usuario.apellido',
  ],
  galpones: ['id', 'nombre', 'tipo', 'observaciones'],
  cuadros: [
    'id',
    'nombre',
    'campo.id',
    'campo.nombre',
    'lote.nombre',
    'observaciones',
  ],
  registros: [
    'id',
    'fecha',
    'fechaCosecha',
    'observaciones',
    'usuario.nombre',
    'usuario.apellido',
  ],
} as const;
