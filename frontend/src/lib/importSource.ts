import type { PreparedSheet } from './flexibleImport';

export interface ImportSource { archivo: string; hoja: string; filasLeidas: number; filasExcluidas: number }
export function importSource(sheet: PreparedSheet | null, excluded: Record<number, boolean>): ImportSource | undefined {
  if (!sheet?.origen) return undefined;
  return { ...sheet.origen, filasLeidas: sheet.rows.length, filasExcluidas: sheet.rows.filter((_row, index) => excluded[index]).length };
}
