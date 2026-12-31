import type { WorkspaceImportMode } from './importWorkspace';

export const importDependencies: Partial<Record<WorkspaceImportMode, WorkspaceImportMode[]>> = {lluvias:['campos','lotes'],trabajos:['campos','lotes','siembras','siembras-historicas','maquinarias','campanias'],'costos-estimados':['campos','lotes','siembras','siembras-historicas','maquinarias','campanias'],'costos-reales':['trabajos','finanzas'],
  cultivos:['campos'],cuadros:['campos'],tareas:['campos'],
  animales:['lotes-ganaderos'],pesajes:['animales'],preneces:['animales'],'controles-ganaderos':['lotes-ganaderos'],
  lotes:['campos'],siembras:['lotes','campanias'],'siembras-historicas':['lotes','campanias'],
  tambo: ['animales'],
  'registros-avicolas': ['galpones'],
  cosechas: ['siembras','siembras-historicas'],
  aplicaciones: ['siembras','siembras-historicas', 'insumos'],
  'cosechas-fruti': ['cultivos'],
  'cosechas-yerba': ['cuadros'],
  mantenimientos: ['maquinarias'],
  'gastos-maquinaria': ['maquinarias'],
};

export interface DependencySheet {
  id: string;
  mode: WorkspaceImportMode | '';
  selected: boolean;
  confirmed?: number;
}

export function pendingDependencies<Sheet extends DependencySheet>(sheet: DependencySheet, sheets: Sheet[]): Sheet[] {
  if (!sheet.mode) return [];
  const modes = importDependencies[sheet.mode] ?? [];
  return sheets.filter(candidate => candidate.id !== sheet.id && candidate.selected && candidate.confirmed === undefined && candidate.mode && modes.includes(candidate.mode));
}

export function orderImportSheets<Sheet extends DependencySheet>(sheets: Sheet[]): Sheet[] {
  const pending = [...sheets];
  const ordered: Sheet[] = [];
  while (pending.length) {
    const index = pending.findIndex(sheet => !pendingDependencies(sheet, pending).length);
    if (index < 0) throw new Error('Las dependencias forman un ciclo. Revisá los destinos antes de importar.');
    ordered.push(...pending.splice(index, 1));
  }
  return ordered;
}
