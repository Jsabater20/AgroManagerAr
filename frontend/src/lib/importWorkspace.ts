import type { WorkBook, WorkSheet } from 'xlsx';
import { domainSpecs } from './domainImport';
import type { DomainImportMode } from './domainImport';
import { animalImportFields, maquinariaImportFields } from './importFields';
import { prepareImportSheet, suggestColumns, suggestHeaderRow } from './flexibleImport';
import type { ImportField, PreparedSheet } from './flexibleImport';

export type WorkspaceImportMode = DomainImportMode | 'animales' | 'maquinarias';
export interface ImportDestinationSuggestion { mode: WorkspaceImportMode; headerRow: number; matches: number; score: number }
export const workspaceLimits = { files: 5, bytes: 20 * 1024 * 1024 };

export function importFieldsFor(mode: WorkspaceImportMode): ImportField[] {
  return mode === 'animales' ? animalImportFields : mode === 'maquinarias' ? maquinariaImportFields : domainSpecs[mode].fields;
}

export function suggestImportDestinations(sheet: WorkSheet, allowed: WorkspaceImportMode[]): ImportDestinationSuggestion[] {
  const candidates: ImportDestinationSuggestion[] = [];
  const frequency = new Map<string, number>();
  for (const mode of allowed) for (const field of importFieldsFor(mode)) frequency.set(field.id, (frequency.get(field.id) ?? 0) + 1);
  for (const mode of allowed) {
    try {
      const fields = importFieldsFor(mode);
      const headerRow = suggestHeaderRow(sheet, fields);
      const prepared = prepareImportSheet(sheet, headerRow);
      const mapping = suggestColumns(prepared.columns, fields).mapping;
      const matched = fields.filter(field => mapping[field.id]);
      if (matched.length < 2) continue;
      const structure=(mode==='campos'||mode==='lotes')&&mapping.nombre&&mapping.hectareas?2:0;
      const score = matched.reduce((total, field) => total + 1 + 4 / (frequency.get(field.id) ?? 1), 0)+structure;
      candidates.push({ mode, headerRow, matches: matched.length, score });
    } catch { continue; }
  }
  return candidates.sort((first, second) => second.score - first.score || second.matches - first.matches).slice(0, 3);
}

export function prepareWorkspaceSheet(sheet: WorkSheet, headerRow: number, archivo: string, hoja: string): PreparedSheet {
  return { ...prepareImportSheet(sheet, headerRow), origen: { archivo: archivo.slice(0, 240), hoja: hoja.slice(0, 100) } };
}

export function scanWorkspaceWorkbook(book: WorkBook, filename: string, allowed: WorkspaceImportMode[]) {
  return book.SheetNames.map(name => {
    const worksheet = book.Sheets[name];
    const suggestions = suggestImportDestinations(worksheet, allowed);
    const headerRow = suggestions[0]?.headerRow ?? suggestHeaderRow(worksheet, allowed.flatMap(importFieldsFor));
    let prepared: PreparedSheet | null = null;
    let error = '';
    try { prepared = prepareWorkspaceSheet(worksheet, headerRow, filename, name); }
    catch (cause) { error = cause instanceof Error ? cause.message : 'No se pudo preparar esta hoja. Revisá sus encabezados.'; }
    return { name, headerRow, suggestions, count: prepared?.rows.length ?? 0, preview: prepared ? { ...prepared, rows: prepared.rows.slice(0, 3), cellIssues: prepared.cellIssues.slice(0, 3), sourceRows: prepared.sourceRows.slice(0, 3) } : null, error };
  });
}

export function workspaceFileIssue(current: Array<{ size: number }>, incoming: Array<{ size: number }>): string {
  if (current.length + incoming.length > workspaceLimits.files) return 'Podés trabajar con hasta 5 archivos por sesión. Quitá alguno o completá esta carga antes de agregar más.';
  if ([...current, ...incoming].reduce((total, file) => total + file.size, 0) > workspaceLimits.bytes) return 'Los archivos de esta sesión superan 20 MB en total. Cargalos en grupos más pequeños.';
  return '';
}
