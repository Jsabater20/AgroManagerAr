import * as XLSX from 'xlsx';

export function parseImportSheet<Row extends Record<string, unknown>>(sheet: XLSX.WorkSheet): Row[] {
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: true });
  if (!rows.length || rows.length > 500) throw new Error('La planilla debe contener entre 1 y 500 filas. Dividí el archivo; no se importará una parte sin avisarte.');
  return rows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [
    key, importCell(value),
  ])) as Row);
}

function importCell(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value !== 'string') return value;
  const match = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return value;
  const iso = match[3] + '-' + match[2].padStart(2,'0') + '-' + match[1].padStart(2,'0');
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0,10) !== iso) throw new Error('Hay una fecha inválida: ' + value);
  return iso;
}
