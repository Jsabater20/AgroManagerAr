import { useState } from 'react';
import type { ReactNode } from 'react';
import { bulkImportEdit, importSelection, importRowStatus } from '../../lib/importEdits';
import type { ImportEdits } from '../../lib/importEdits';
import type { WorkspaceImportMode } from '../../lib/importWorkspace';
import { useImportQuota } from '../../hooks/useImportQuota';

interface Props {
  compact?:boolean;
  quotaMode?: WorkspaceImportMode;
  quotaRows?: Array<Record<string,unknown>|null>;
  rows: Record<string,string>[];
  fields: Array<{id:string;label:string;optional?:boolean}>;
  sourceRows: number[];
  excluded: Record<number,boolean>;
  edits: ImportEdits;
  disabled: boolean;
  completed?: boolean;
  downloadDisabled?: boolean;
  issue: (row:Record<string,string>,index:number)=>string;
  onEdits: (edits:ImportEdits)=>void;
  onExcluded: (excluded:Record<number,boolean>)=>void;
  extra?: (index:number)=>ReactNode;
  exportExtras?: (index:number)=>Record<string,string>;
}
export default function ImportRowEditor(props:Props) {
  const {rows,fields,sourceRows,excluded,edits,disabled,issue,onEdits,onExcluded,extra,exportExtras}=props;
  const [key,setKey]=useState(fields[0]?.id??'');
  const [value,setValue]=useState('');
  const [match,setMatch]=useState('');
  const [scope,setScope]=useState<'included'|'empty'|'matching'>('empty');
  const [page,setPage]=useState(0);
  const [error,setError]=useState('');
  const [filter,setFilter]=useState('all');
  const [selected,setSelected]=useState<Record<number,boolean>>({});
  const [showOptional,setShowOptional]=useState(false);
  const [selectRows,setSelectRows]=useState(false);
  const displayFields=props.compact&&!showOptional?fields.filter(field=>!field.optional||['nombre','caravana','patente','lote'].includes(field.id)):fields;
  const pageSize=props.compact?10:25;
  const quota=useImportQuota(props.quotaMode??'finanzas',props.completed?[]:(props.quotaRows??[]).flatMap((row,index)=>row&&!excluded[index]&&!issue(rows[index],index)?[row]:[]));
  function quotaIssue(index:number) {
    if(props.completed||excluded[index]||!quota.data||quota.data.permitido)return '';
    const payload=props.quotaRows?.[index];
    if(!payload)return '';
    if(props.quotaMode==='trabajos'&&payload.estado!=='PENDIENTE')return '';
    const parent=Number(payload.cultivoId??payload.cuadroId);
    const exceeded=quota.data.cupos.some(item=>(item.destinoId===undefined||item.destinoId===parent)&&item.disponibles!==null&&item.solicitados>item.disponibles);
    return exceeded?'Cupo del plan excedido para este grupo. Elegí qué filas excluir.':'';
  }
  const statuses=rows.map((row,index)=>importRowStatus(props.completed?'':issue(row,index)||quotaIssue(index),!!excluded[index],fields.some(field=>field.optional&&!row[field.id]?.trim())));
  const visible=rows.map((row,index)=>({row,index})).filter(({row,index})=>filter==='all'||(filter==='errors'?Boolean(issue(row,index)):filter==='ready'?['ready','optional'].includes(statuses[index]):statuses[index]===filter));
  function applySelected(text:string) {
    const next={...edits};
    rows.forEach((_row,index)=>{if(selected[index]&&!excluded[index])next[index]={...next[index],[key]:text};});
    onEdits(next);
  }
  const selection=importSelection(rows,excluded,issue,props.completed);
  const currentPage=Math.min(page,Math.max(0,Math.ceil(visible.length/pageSize)-1));
  const selectedField=fields.find(field=>field.id===key);
  async function download() {
    try {
      const XLSX=await import('xlsx');
      const data=selection.pending.map(index=>({...rows[index],...exportExtras?.(index),'Fila original':sourceRows[index]??index+2,'Motivo':issue(rows[index],index)||'Excluida por el usuario'}));
      const book=XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(data),'Pendientes');
      XLSX.writeFile(book,'agromanager-pendientes.xlsx');
    }catch{setError('No pudimos descargar los pendientes. Reintentá antes de cerrar.');}
  }
  function edit(index:number,field:string,text:string) {onEdits({...edits,[index]:{...edits[index],[field]:text}});}
  return <section className="my-4 space-y-3 rounded-xl border border-slate-300 p-3 text-slate-900 dark:border-slate-600 dark:text-slate-100">
    <h3 className="font-bold">{props.compact?'Vista previa de los registros':'Completar y corregir sin ir uno por uno'}</h3>
    <p role="status" className="text-sm">{selection.ready.length} {props.completed?'importadas':'listas e incluidas'} · {selection.pending.length} pendientes o excluidas.</p>
    {props.compact&&selection.pending.length>0&&!props.completed&&<button type="button" disabled={disabled} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>onExcluded(Object.fromEntries(rows.map((row,index)=>[index,Boolean(issue(row,index))])))}>Incluir solo filas válidas</button>}
    <details open={!props.compact||undefined}><summary className="cursor-pointer text-sm font-semibold">Filtros y correcciones avanzadas</summary>
    {props.compact&&<label className="my-2 flex gap-2 text-sm"><input type="checkbox" checked={selectRows} onChange={event=>setSelectRows(event.target.checked)}/>Seleccionar filas individuales para corrección masiva</label>}
    <label className="block text-sm">Mostrar<select className="input mt-1 w-full" value={filter} onChange={event=>{setFilter(event.target.value);setPage(0);}}><option value="all">Todas las filas</option><option value="errors">Con errores o relaciones pendientes</option><option value="ready">Listas para importar</option><option value="optional">Opcionales sin completar</option><option value="required">Obligatorios faltantes</option><option value="relation">Relaciones pendientes</option><option value="duplicate">Posibles duplicados</option><option value="format">Errores de formato</option><option value="incompatible">Datos incompatibles</option><option value="quota">Límites del plan</option><option value="excluded">Excluidas</option></select></label>
    <div className="flex flex-wrap gap-2 text-sm"><button disabled={disabled} type="button" className="rounded-lg border px-3 py-2" onClick={()=>setSelected(Object.fromEntries(visible.map(({index})=>[index,true])))}>Seleccionar las filas filtradas</button><button disabled={disabled} type="button" className="rounded-lg border px-3 py-2" onClick={()=>setSelected({})}>Limpiar selección</button><button disabled={disabled||!value.trim()||!Object.values(selected).some(Boolean)} type="button" className="rounded-lg border px-3 py-2" onClick={()=>applySelected(value)}>Aplicar valor solo a seleccionadas</button></div>
    <div className="grid gap-2 sm:grid-cols-3"><label className="text-sm">Columna<select disabled={disabled} className="input mt-1 w-full" value={key} onChange={event=>setKey(event.target.value)}>{fields.map(field=><option key={field.id} value={field.id}>{field.label}</option>)}</select></label>
      <label className="text-sm">Aplicar a<select disabled={disabled} className="input mt-1 w-full" value={scope} onChange={event=>setScope(event.target.value as typeof scope)}><option value="empty">Vacíos de filas incluidas</option><option value="included">Todas las filas incluidas</option><option value="matching">Incluidas con un valor específico</option></select></label>
      <label className="text-sm">Nuevo valor<input disabled={disabled} className="input mt-1 w-full" value={value} onChange={event=>setValue(event.target.value)}/></label>
      {scope==='matching'&&<label className="text-sm">Valor exacto a reemplazar<input disabled={disabled} className="input mt-1 w-full" value={match} onChange={event=>setMatch(event.target.value)}/></label>}
    </div>
    <div className="flex flex-wrap gap-2"><button type="button" disabled={disabled||!key||!value.trim()} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50" onClick={()=>onEdits(bulkImportEdit(rows,excluded,edits,key,value,scope,match))}>Aplicar valor</button>
      <button type="button" disabled={disabled||!selectedField?.optional} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50" onClick={()=>onEdits(bulkImportEdit(rows,excluded,edits,key,'',scope,match))}>Dejar opcional sin completar</button>
      <button type="button" disabled={disabled} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>onExcluded(Object.fromEntries(rows.map((row,index)=>[index,Boolean(issue(row,index))])))}>Incluir solo filas válidas</button>
      <button type="button" disabled={disabled} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>onExcluded({})}>Revisar todas otra vez</button>
    </div>
    <p className="text-xs">El formato numérico elegido arriba se aplica al archivo. En las correcciones escribí números sin separador de miles y con punto decimal; fechas DD/MM/AAAA o AAAA-MM-DD. Un vacío no equivale a una medición de cero: revisá los valores por defecto indicados para esta carga. Desde el centro de importación podés guardar un borrador local con «Guardar avance y volver». Si no guardás un borrador, descargá los pendientes antes de cerrar.</p>
    <p className="text-xs">{rows.filter((row,index)=>!excluded[index]&&fields.some(field=>field.optional&&!row[field.id]?.trim())).length} filas incluidas con opcionales sin completar: no bloquean la importación. Cambiar las correspondencias descarta las correcciones de esta vista.</p>
    </details>
    {props.compact&&fields.some(field=>field.optional)&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showOptional} onChange={event=>setShowOptional(event.target.checked)}/>Mostrar todas las columnas</label>}
    {selection.pending.length>0&&<button type="button" disabled={props.downloadDisabled??disabled} onClick={()=>void download()} className="rounded-lg border border-sky-700 px-3 py-2 text-sm font-semibold text-sky-800 dark:text-sky-300">Descargar {selection.pending.length} pendientes</button>}
    {error&&<p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
    <div className="overflow-auto"><table className="min-w-full text-left text-xs"><thead><tr>{(!props.compact||selectRows)&&<th className="p-2">Seleccionar</th>}<th className="p-2">Incluir</th><th className="p-2">Fila</th>{displayFields.map(field=><th className="p-2" key={field.id}>{field.label}</th>)}{extra&&<th>Asignación</th>}<th>Revisión</th></tr></thead><tbody>{visible.slice(currentPage*pageSize,currentPage*pageSize+pageSize).map(({row,index})=>{
      return <tr key={index} className="border-t border-slate-300 dark:border-slate-600">{(!props.compact||selectRows)&&<td><input disabled={disabled} type="checkbox" aria-label={'Seleccionar fila '+sourceRows[index]} checked={!!selected[index]} onChange={event=>setSelected({...selected,[index]:event.target.checked})}/></td>}<td><input disabled={disabled} type="checkbox" aria-label={'Incluir fila '+sourceRows[index]} checked={!excluded[index]} onChange={event=>onExcluded({...excluded,[index]:!event.target.checked})}/></td><td>{sourceRows[index]??index+2}</td>{displayFields.map(field=><td key={field.id} className="p-1"><input disabled={disabled} aria-label={field.label+' fila '+sourceRows[index]} className="input min-w-32 text-xs" value={row[field.id]??''} onChange={event=>edit(index,field.id,event.target.value)}/></td>)}{extra&&<td>{extra(index)}</td>}<td className="min-w-52">{props.completed&&!excluded[index]?'Importada':(issue(row,index)||quotaIssue(index))|| (excluded[index]?'Excluida':'Lista')}</td></tr>;
    })}</tbody></table></div>
    <div className="flex items-center justify-end gap-3 text-sm"><button type="button" disabled={disabled||currentPage===0} onClick={()=>setPage(currentPage-1)}>Anterior</button><span>Página {currentPage+1} de {Math.max(1,Math.ceil(visible.length/pageSize))}</span><button type="button" disabled={disabled||(currentPage+1)*pageSize>=visible.length} onClick={()=>setPage(currentPage+1)}>Siguiente</button></div>
  </section>;
}
