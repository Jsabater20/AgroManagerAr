import { useState } from 'react';
import * as XLSX from 'xlsx';
import { parseImportSheet } from '../../lib/importSheet';
import { getErrorMessage } from '../../lib/errorMessage';

type Mode = 'cultivos' | 'cosechas-fruti' | 'cuadros' | 'cosechas-yerba' | 'tareas' | 'mantenimientos' | 'gastos-maquinaria';
type Field = { key: string; label: string; kind?: 'number' | 'integer' | 'date'; required?: boolean };
const field = (key: string, label: string, kind?: Field['kind'], required = false): Field => ({ key, label, kind, required });
const specs: Record<Mode, { title: string; reference: string; fields: Field[] }> = {
  tareas: { title: 'tareas rurales', reference: 'campoId', fields: [field('titulo','Título',undefined,true),field('tipo','Tipo',undefined,true),field('fechaProgramada','Fecha programada','date',true),field('fechaLimite','Fecha límite','date'),field('prioridad','Prioridad'),field('repetir','Repetición'),field('descripcion','Descripción')] },
  mantenimientos: { title: 'mantenimientos', reference: '', fields: [field('tipo','Tipo',undefined,true),field('fecha','Fecha','date',true),field('descripcion','Descripción'),field('horasUso','Horas de uso','number'),field('costo','Costo','number'),field('proximoMantenimiento','Próximo mantenimiento','date')] },
  'gastos-maquinaria': { title: 'gastos de maquinaria', reference: '', fields: [field('tipo','Tipo',undefined,true),field('fecha','Fecha','date',true),field('descripcion','Descripción',undefined,true),field('monto','Monto','number',true)] },
  cultivos: { title: 'cultivos', reference: 'campoId', fields: [field('nombre','Nombre',undefined,true),field('especie','Especie',undefined,true),field('sistema','Sistema',undefined,true),field('fechaInicio','Fecha de inicio','date',true),field('variedad','Variedad'),field('fechaEstimadaCosecha','Fecha estimada de cosecha','date'),field('superficieM2','Superficie m²','number'),field('cantidadPlantas','Cantidad de plantas','integer')] },
  cuadros: { title: 'cuadros', reference: 'campoId', fields: [field('nombre','Nombre',undefined,true),field('superficieHa','Superficie ha','number'),field('edadPlantacion','Edad de plantación','integer')] },
  'cosechas-fruti': { title: 'cosechas', reference: 'cultivoId', fields: [field('fechaCosecha','Fecha de cosecha','date',true),field('kgPrimera','Kg primera','number'),field('kgSegunda','Kg segunda','number'),field('kgDescarte','Kg descarte','number'),field('destino','Destino')] },
  'cosechas-yerba': { title: 'cosechas', reference: 'cuadroId', fields: [field('fechaCosecha','Fecha de cosecha','date',true),field('kgHojaVerde','Kg hoja verde','number',true),field('kgCanchada','Kg canchada','number'),field('jornales','Jornales','number')] },
};
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/gi,'').toLowerCase();
function dateValue(raw: unknown): string {
  if (raw instanceof Date) return raw.toISOString();
  const text = String(raw).trim();
  const local = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso = local ? local[3] + '-' + local[2].padStart(2,'0') + '-' + local[1].padStart(2,'0') : text;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw Error('Usá fechas DD/MM/AAAA o AAAA-MM-DD');
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0,10) !== iso) throw Error('Fecha inválida');
  return date.toISOString();
}
export default function ProductionImportButton({ mode, choices = [], onImport }: { mode: Mode; choices?: Array<{ id: number; nombre: string }>; onImport: (rows: Record<string, unknown>[]) => Promise<{ importados: number }> }) {
  const spec = specs[mode];
  const fields = [...spec.fields, field('observaciones','Observaciones')];
  const [open,setOpen] = useState(false);
  const [rows,setRows] = useState<Record<string,unknown>[]>([]);
  const [headers,setHeaders] = useState<string[]>([]);
  const [mapping,setMapping] = useState<Record<string,string>>({});
  const [parent,setParent] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [done,setDone] = useState<number|null>(null);
  async function load(file?: File) {
    if (!file) return;
    setRows([]); setHeaders([]); setError(''); setDone(null);
    try {
      if (!/\.(xlsx|csv)$/i.test(file.name) || file.size > 10*1024*1024) throw Error('Elegí Excel o CSV de hasta 10 MB.');
      const book = XLSX.read(await file.arrayBuffer(), { cellDates: true, raw: true });
      const parsed = parseImportSheet<Record<string,unknown>>(book.Sheets[book.SheetNames[0]]);
      if (!parsed.length || parsed.length > 500) throw Error('La planilla debe tener entre 1 y 500 filas.');
      const columns = Object.keys(parsed[0]);
      const next: Record<string,string> = {};
      fields.forEach(item => { next[item.key] = columns.find(column => [item.key,item.label].some(alias => normalize(column) === normalize(alias))) ?? ''; });
      setHeaders(columns); setMapping(next); setRows(parsed);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo leer.'); }
  }
  const reviewed = rows.map(row => {
    const data: Record<string,unknown> = spec.reference ? { [spec.reference]: Number(parent) } : {};
    const issues: string[] = [];
    for (const item of fields) {
      const raw = row[mapping[item.key]];
      if (raw === '' || raw === undefined || raw === null) { if(item.required) issues.push('Falta ' + item.label); continue; }
      try {
        if (item.kind === 'date') data[item.key] = dateValue(raw);
        else if (item.kind) {
          const value = Number(String(raw).replace(',','.'));
          if (!Number.isFinite(value) || value < 0 || (item.kind === 'integer' && !Number.isInteger(value))) throw Error(item.label + ' inválido');
          data[item.key] = value;
        } else {
          data[item.key] = String(raw).trim();
          if (item.required && !data[item.key]) issues.push('Falta ' + item.label);
        }
      } catch (cause) { issues.push(cause instanceof Error ? cause.message : 'Valor inválido'); }
    }
    if (mode === 'cultivos') {
      const value = String(data.sistema ?? '').toUpperCase().replace(/\s+/g,'_');
      if (!['HUERTA','INVERNADERO','CAMPO_ABIERTO','MONTE_FRUTAL','OTRO'].includes(value)) issues.push('Sistema no reconocido');
      data.sistema = value;
    }
    if (mode === 'cosechas-fruti' && Number(data.kgPrimera ?? 0)+Number(data.kgSegunda ?? 0)+Number(data.kgDescarte ?? 0) <= 0) issues.push('Falta cantidad cosechada');
    if (mode === 'cosechas-yerba' && Number(data.kgHojaVerde ?? 0) <= 0) issues.push('Hoja verde debe ser mayor a cero');
    const enumOptions: Record<string,string[]> = mode === 'tareas' ? {
      tipo: ['SIEMBRA','COSECHA','FUMIGACION','FERTILIZACION','RIEGO','MANTENIMIENTO','VETERINARIA','OTRO'],
      prioridad: ['BAJA','MEDIA','ALTA','URGENTE'], repetir: ['UNICA','SEMANAL','QUINCENAL','MENSUAL'],
    } : mode === 'mantenimientos' ? { tipo: ['CAMBIO_ACEITE','REVISION_GENERAL','REPARACION','OTRO'] }
      : mode === 'gastos-maquinaria' ? { tipo: ['COMBUSTIBLE','REPARACION','REPUESTO','SERVICIO','SEGURO','OTRO'] } : {};
    for (const [key, options] of Object.entries(enumOptions)) {
      if (data[key] === undefined) continue;
      const found = options.find(option => normalize(option) === normalize(String(data[key])));
      if (!found) issues.push(key + ': usá ' + options.join(', '));
      else data[key] = found;
    }
    if (mode === 'tareas' && data.fechaLimite && String(data.fechaLimite) < String(data.fechaProgramada)) issues.push('La fecha límite es anterior a la programada');
    if (mode === 'mantenimientos' && data.proximoMantenimiento && String(data.proximoMantenimiento) < String(data.fecha)) issues.push('Próximo mantenimiento anterior a la fecha');
    return { data, issues };
  });
  const keys = reviewed.map(({ data }) => mode === 'tareas' ? [data.titulo,data.fechaProgramada,parent].join('|').toLowerCase()
    : mode === 'mantenimientos' ? [data.tipo,data.fecha,data.descripcion ?? '',data.costo ?? ''].join('|').toLowerCase()
    : mode === 'gastos-maquinaria' ? [data.tipo,data.fecha,data.descripcion,data.monto].join('|').toLowerCase()
    : String(data.nombre ?? data.fechaCosecha ?? '').toLowerCase());
  const duplicate = new Set(keys).size !== keys.length;
  async function submit() {
    setBusy(true); setError('');
    try { const result = await onImport(reviewed.map(row => row.data)); setDone(result.importados); setRows([]); }
    catch(cause) { setError(getErrorMessage(cause,'No se pudo importar. No se guardaron filas.')); }
    finally { setBusy(false); }
  }
  return <><button type="button" onClick={() => { setOpen(true); setDone(null); }} className="rounded-lg border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-400 dark:text-emerald-300 dark:hover:bg-emerald-950">Importar {spec.title}</button>
    {open && <div role="dialog" aria-modal="true" aria-label={'Importar '+spec.title} className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"><section className="max-h-[90vh] w-full max-w-5xl overflow-auto rounded-2xl border border-slate-300 bg-white p-5 text-slate-900 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
      <h2 className="text-xl font-bold">Importar {spec.title}</h2>
      <p className="my-3 text-sm">{spec.reference ? 'Elegí el destino de todas las filas. Para otro destino, usá otra planilla.' : 'Todos los registros se vincularán a la maquinaria abierta; no modificarán otras máquinas ni crearán movimientos adicionales en Finanzas.'} Revisá las columnas y confirmá. Máximo: 500 filas.</p>
      {spec.reference && <label className="block text-sm">Destino<select disabled={busy} className="input my-2 w-full" value={parent} onChange={event=>setParent(event.target.value)}><option value="">Seleccioná un destino</option>{choices.map(choice=><option key={choice.id} value={choice.id}>{choice.nombre}</option>)}</select></label>}
      {spec.reference && !choices.length && <p className="text-amber-700 dark:text-amber-300">Primero creá un campo o importá el cultivo/cuadro correspondiente.</p>}
      <input disabled={busy} type="file" accept=".xlsx,.csv" onChange={event=>void load(event.target.files?.[0])}/>
      {headers.length>0 && done===null && <><div className="my-4 grid gap-3 sm:grid-cols-3">{fields.map(item=><label className="text-sm" key={item.key}>{item.label}{item.required?' *':''}<select disabled={busy} className="input mt-1 w-full" value={mapping[item.key]??''} onChange={event=>setMapping(current=>({...current,[item.key]:event.target.value}))}><option value="">No importar</option>{headers.map(header=><option key={header}>{header}</option>)}</select></label>)}</div><p>{rows.length} filas. Vista previa de las primeras 30. {mode === 'cultivos' ? 'Sistemas: huerta, invernadero, campo abierto, monte frutal u otro.' : 'Los valores inválidos se muestran en Revisión. Las tareas se importan pendientes; prioridad y repetición usan los valores actuales de la aplicación.'}</p><div className="my-3 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th>Fila</th>{fields.map(item=><th className="p-2" key={item.key}>{item.label}</th>)}<th>Revisión</th></tr></thead><tbody>{reviewed.slice(0,30).map((row,index)=><tr className="border-t border-slate-300 dark:border-slate-600" key={index}><td>{index+2}</td>{fields.map(item=><td className="p-2" key={item.key}>{String(row.data[item.key]??'')}</td>)}<td>{row.issues.join('; ')||'Lista'}</td></tr>)}</tbody></table></div>{duplicate&&<p className="text-red-700 dark:text-red-300">Hay nombres o fechas repetidas. Corregí la planilla.</p>}</>}
      {error&&<p role="alert" className="my-3 text-red-700 dark:text-red-300">{error}</p>}{done!==null&&<p role="status" className="my-4 font-semibold">Importación completada: {done} registros.</p>}
      <footer className="mt-4 flex justify-end gap-3"><button disabled={busy} type="button" className="rounded-lg border px-4 py-2" onClick={()=>setOpen(false)}>Cerrar</button>{rows.length>0&&done===null&&<button type="button" onClick={()=>void submit()} disabled={busy||Boolean(spec.reference && !parent)||duplicate||reviewed.some(row=>row.issues.length>0)} className="rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">{busy?'Importando…':'Confirmar importación'}</button>}</footer>
    </section></div>}
  </>;
}
