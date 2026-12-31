import { choiceLabel, domainSpecs, importName } from './domainImport';
import type { DomainContext, DomainImportMode } from './domainImport';
import { mappedValue, suggestColumns } from './flexibleImport';
import type { PreparedSheet, NumberFormat } from './flexibleImport';
import type { WorkspaceImportMode } from './importWorkspace';
import { importFieldsFor } from './importWorkspace';

export interface ImportProvider { sourceId: string; title: string; mode: WorkspaceImportMode; names: string[]; confirmed: boolean }
export function importProvider(sourceId: string, title: string, mode: WorkspaceImportMode, sheet: PreparedSheet, format: NumberFormat, confirmed: boolean): ImportProvider {
  const mapping = suggestColumns(sheet.columns, importFieldsFor(mode)).mapping;
  const names = sheet.rows.flatMap(row => ['nombre','caravana','titulo','concepto'].map(key => mappedValue(row,mapping[key],'text',format).trim()).filter(Boolean));
  return { sourceId, title, mode, names: [...new Set(names)], confirmed };
}
export function matchingProviders(field: string, value: string, providers: ImportProvider[]) {
  const modes: Record<string, WorkspaceImportMode> = { actividad:'trabajos',movimiento:'finanzas',loteGanadero:'lotes-ganaderos',campo:'campos',lote:'lotes',campania:'campanias',animal:'animales', insumo:'insumos', galpon:'galpones', destinoCultivo:'cultivos', cuadro:'cuadros', siembra:'siembras' };
  return providers.filter(provider => provider.mode === modes[field] && provider.names.some(name => importName(name) === importName(value)));
}
export function manualImportSheet(mode: WorkspaceImportMode): PreparedSheet {
  const fields = importFieldsFor(mode);
  return { headers: fields.map(field=>field.id), columns: fields.map((field,index)=>({key:field.id,label:field.label??field.id,letter:String(index+1)})), rows:[{}], sourceRows:[2], cellIssues:[{}], origen:{archivo:'Preparación manual',hoja:mode} };
}

export function reviewImportRelations(mode: DomainImportMode, sheet: PreparedSheet, format: NumberFormat, context: DomainContext) {
  const fields = domainSpecs[mode].fields;
  const mapping = suggestColumns(sheet.columns, fields).mapping;
  return fields.filter(field => field.relation && mapping[field.id]).flatMap(field => {
    const column = mapping[field.id]!;
    const groups = new Map<string, number[]>();
    sheet.rows.forEach((row, index) => {
      const value = mappedValue(row, column, 'text', format).trim();
      const type=field.id==='recurso'?mappedValue(row,mapping.recursoTipo,'text',format):field.id==='lote'?mappedValue(row,mapping.campo,'text',format):'';
      const key=JSON.stringify([type,value]);
      if (value) groups.set(key, [...(groups.get(key) ?? []), index]);
    });
    return [...groups].flatMap(([group, rows]) => {
      const [type,value]=JSON.parse(group) as [string,string];
      let options = context.choices?.[field.id] ?? [];
      if(field.id==='recurso')options=options.filter(option=>importName(option.resourceType??'')===importName(type));
      if(field.id==='lote'&&type){const fields=(context.choices?.campo??[]).filter(option=>choiceLabel(option)===type||[option.nombre,...(option.aliases??[])].some(name=>importName(name)===importName(type)));if(fields.length===1)options=options.filter(option=>option.parentId===fields[0].id);}
      const matches = options.filter(option => choiceLabel(option) === value || [option.nombre, ...(option.aliases ?? [])].some(name => importName(name) === importName(value)));
      return matches.length === 1 ? [] : [{ id: field.id + ':' + group, field:field.id, label: field.label+(type?' · '+type:''), column, value, rows, options, ambiguous: matches.length > 1 }];
    });
  });
}

export function assignImportRelation(sheet: PreparedSheet, column: string, rows: number[], value: string): PreparedSheet {
  const selected = new Set(rows);
  return { ...sheet, rows: sheet.rows.map((row, index) => selected.has(index) ? { ...row, [column]: value } : row), cellIssues: sheet.cellIssues.map((issues,index)=>{
    if(!selected.has(index))return issues;
    const next={...issues};delete next[column];return next;
  }) };
}
