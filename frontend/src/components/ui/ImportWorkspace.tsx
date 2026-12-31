import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuthStore } from '../../store/auth.store';
import type { ImportGuide } from '../../config/imports';
import { readImportWorkbook } from '../../lib/flexibleImport';
import type { NumberFormat, PreparedSheet } from '../../lib/flexibleImport';
import { prepareWorkspaceSheet, scanWorkspaceWorkbook, workspaceFileIssue } from '../../lib/importWorkspace';
import type { ImportDestinationSuggestion, WorkspaceImportMode } from '../../lib/importWorkspace';
import { getErrorMessage } from '../../lib/errorMessage';
import { orderImportSheets, pendingDependencies } from '../../lib/importDependencies';
import { importProvider } from '../../lib/importRelationReview';
import type { ImportProvider } from '../../lib/importRelationReview';
import { deleteImportDraft, draftScope, pendingReview, readImportDraft, writeImportDraft } from '../../lib/importDraft';
import type { ImportReviewDraft } from '../../lib/importDraft';

const ImportWorkspaceReview = lazy(() => import('./ImportWorkspaceReview'));

interface WorkspaceFile { id: string; file: File }
interface WorkspaceSheet {
  id: string;
  fileId: string;
  filename: string;
  name: string;
  headerRow: number;
  format: NumberFormat;
  mode: WorkspaceImportMode | '';
  suggestions: ImportDestinationSuggestion[];
  selected: boolean;
  count: number;
  preview: PreparedSheet | null;
  error: string;
  confirmed?: number;
}
interface ActiveReview { id: string; mode: WorkspaceImportMode; sheet: PreparedSheet; format: NumberFormat; providers:ImportProvider[] }
const signature = (file: File) => JSON.stringify([file.name, file.size, file.lastModified]);
interface WorkspaceDraft { version:1; userId:number; orgId:number;files:WorkspaceFile[];sheets:WorkspaceSheet[];reviews:Record<string,ImportReviewDraft>;completed:string[] }
function compatibleDraft(value:WorkspaceDraft,userId:number,orgId:number):boolean {
  return !!value&&value.version===1&&value.userId===userId&&value.orgId===orgId&&Array.isArray(value.files)&&value.files.length<=5&&value.files.every(item=>!!item&&typeof item.id==='string'&&item.file instanceof Blob&&typeof item.file.name==='string')&&Array.isArray(value.sheets)&&value.sheets.length<=150&&value.sheets.every(item=>!!item&&typeof item.id==='string'&&typeof item.name==='string'&&typeof item.filename==='string'&&Number.isInteger(item.headerRow)&&item.headerRow>=1&&value.files.some(file=>file.id===item.fileId));
}

export default function ImportWorkspace({ choices, owner }: { choices: ImportGuide[]; owner: boolean }) {
  const {orgId}=useParams();
  const userId=useAuthStore(state=>state.usuario?.id);
  const key=userId&&Number.isSafeInteger(Number(orgId))&&Number(orgId)>0?draftScope(userId,Number(orgId)):'';
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [sheets, setSheets] = useState<WorkspaceSheet[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState<ActiveReview | null>(null);
  const [reviews,setReviews]=useState<Record<string,ImportReviewDraft>>({});
  const [activeDraft,setActiveDraft]=useState<ImportReviewDraft|undefined>();
  const [available,setAvailable]=useState<{payload:WorkspaceDraft;saved:number}|null>(null);
  const [enabled,setEnabled]=useState(false);
  const [saved,setSaved]=useState<number|null>(null);
  const [storageError,setStorageError]=useState('');
  const revision=useRef(0);
  const completed=useRef<string[]>([]);
  const queue=useRef<Promise<unknown>>(Promise.resolve());
  const latest=useRef({files,sheets,reviews});
  useEffect(()=>{latest.current={files,sheets,reviews};},[files,sheets,reviews]);
  useEffect(()=>{if(!key)return;let live=true;void readImportDraft<WorkspaceDraft>(key).then(result=>{
    if(!live)return;
    if(result&&!compatibleDraft(result.payload,Number(userId),Number(orgId)))throw Error('El borrador no es compatible con esta cuenta.');
    revision.current=result?.saved??0;setAvailable(result);
  }).catch(()=>{if(live)setStorageError('No pudimos recuperar el guardado local. Conservá tus archivos originales.');});return()=>{live=false;};},[key,userId,orgId]);
  const persist=useCallback((value:typeof latest.current)=>{
    if(!key)return Promise.reject(Error('Iniciá sesión y elegí un establecimiento antes de guardar.'));
    const payload:WorkspaceDraft={version:1,userId:Number(userId),orgId:Number(orgId),...value,completed:[...completed.current]};
    const operation=queue.current.catch(()=>undefined).then(()=>writeImportDraft(key,payload,revision.current)).then(stamp=>{revision.current=stamp;setSaved(stamp);setStorageError('');setAvailable(null);}).catch(error=>{setStorageError(error instanceof Error?error.message:'No se pudo guardar el borrador.');throw Object.assign(new Error('No se pudo guardar el avance. Reintentá o descargá los pendientes.'),{response:{status:409}});});
    queue.current=operation;return operation;
  },[key,userId,orgId]);
  useEffect(()=>{if(!enabled||!files.length||busy||active)return;const timer=setTimeout(()=>{void persist({files,sheets,reviews}).catch(()=>undefined);},600);return()=>clearTimeout(timer);},[files,sheets,reviews,enabled,busy,active,persist]);
  async function checkpoint(id:string,draft:ImportReviewDraft,force=false) {
    const current=latest.current;
    const request=draft.lastRequest as {key?:string}|null;
    const count=draft.done??draft.resultado;
    let nextSheets=current.sheets;
    if(typeof count==='number'&&request?.key&&!completed.current.includes(request.key)) {
      completed.current=[...completed.current,request.key];
      nextSheets=current.sheets.map(sheet=>sheet.id===id?{...sheet,confirmed:(sheet.confirmed??0)+count}:sheet);
    }
    const value={...current,sheets:nextSheets,reviews:{...current.reviews,[id]:draft}};
    latest.current=value;setSheets(value.sheets);setReviews(value.reviews);
    if(enabled||force)await persist(value);
  }
  async function saveReview(id:string,draft:ImportReviewDraft) {
    if(available&&!enabled&&!window.confirm('¿Reemplazar el borrador guardado en este navegador por la sesión actual?'))throw Error('Guardado cancelado.');
    await checkpoint(id,draft,true);setEnabled(true);setActive(null);
  }
  function restore() {
    if(!available)return;
    if(files.length&&!window.confirm('¿Reemplazar la sesión abierta por el borrador? No se borrarán registros importados.'))return;
    const value=available.payload;
    completed.current=Array.isArray(value.completed)?value.completed.filter(item=>typeof item==='string'):[];latest.current={files:value.files,sheets:value.sheets,reviews:value.reviews??{}};
    setFiles(value.files);setSheets(value.sheets);setReviews(value.reviews??{});setSaved(available.saved);setEnabled(true);setAvailable(null);
  }
  const inFlight = useRef(false);
  const pending = sheets.some(sheet => sheet.confirmed === undefined || sheet.confirmed < sheet.count);
  useEffect(() => {
    if (!pending) return;
    function beforeUnload(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [pending]);

  function update(id: string, values: Partial<WorkspaceSheet>) {
    if(values.mode!==undefined||values.headerRow!==undefined||values.format!==undefined) {
      if(latest.current.reviews[id]?.uncertain){setErrors(['Primero retomá la confirmación pendiente de esta hoja antes de cambiar su destino o formato.']);return;}
      const next={...latest.current.reviews};delete next[id];latest.current={...latest.current,reviews:next};setReviews(next);
    }
    setSheets(current => current.map(sheet => sheet.id === id ? { ...sheet, ...values } : sheet));
  }

  async function addFiles(incoming: File[]) {
    if (inFlight.current || !incoming.length) return;
    const limitIssue = workspaceFileIssue(files.map(item => item.file), incoming);
    if (limitIssue) { setErrors([limitIssue]); return; }
    inFlight.current = true;
    setBusy(true);
    const nextFiles: WorkspaceFile[] = [];
    const nextSheets: WorkspaceSheet[] = [];
    const issues: string[] = [];
    const known = new Set(files.map(item => signature(item.file)));
    const allowed = choices.map(choice => choice.id as WorkspaceImportMode);
    try {
      for (const file of incoming) {
        if (known.has(signature(file))) { issues.push(file.name + ': ya está agregado a esta sesión.'); continue; }
        try {
          const book = readImportWorkbook(await file.arrayBuffer(), file.name);
          const fileId = crypto.randomUUID();
          for (const scan of scanWorkspaceWorkbook(book, file.name, allowed)) {
            nextSheets.push({ ...scan, id: crypto.randomUUID(), fileId, filename: file.name, format: 'argentina', mode: '', selected: scan.suggestions.length > 0 && !scan.error });
            await new Promise(resolve => setTimeout(resolve, 0));
          }
          known.add(signature(file));
          nextFiles.push({ id: fileId, file });
        } catch (cause) { issues.push(file.name + ': ' + getErrorMessage(cause, 'No se pudo leer el archivo.')); }
      }
      setFiles(current => [...current, ...nextFiles]);
      setSheets(current => [...current, ...nextSheets]);
      setErrors(issues);
    } finally { inFlight.current = false; setBusy(false); }
  }

  async function review(source: WorkspaceSheet) {
    if (inFlight.current || !source.mode || !choices.some(choice => choice.id === source.mode)) return;
    const previous=reviews[source.id];
    const draft=(previous?.done!==null&&typeof previous?.done==='number')||(previous?.resultado!==null&&typeof previous?.resultado==='number')?pendingReview(previous):previous;
    if(source.confirmed!==undefined&&!draft)return;
    const file = files.find(item => item.id === source.fileId)?.file;
    if (!file) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const book = readImportWorkbook(await file.arrayBuffer(), file.name);
      const prepared = (draft?.sheet??draft?.prepared) as PreparedSheet|undefined ?? prepareWorkspaceSheet(book.Sheets[source.name], source.headerRow, file.name, source.name);
      update(source.id, { error: '' });
      const providers:ImportProvider[]=[];
      const books=new Map([[source.fileId,book]]);
      for(const candidate of sheets.filter(item=>item.id!==source.id&&item.selected&&item.mode)) {
        try {
          const candidateFile=files.find(item=>item.id===candidate.fileId)?.file;
          if(!candidateFile)continue;
          let candidateBook=books.get(candidate.fileId);
          if(!candidateBook){candidateBook=readImportWorkbook(await candidateFile.arrayBuffer(),candidateFile.name);books.set(candidate.fileId,candidateBook);}
          const candidateSheet=prepareWorkspaceSheet(candidateBook.Sheets[candidate.name],candidate.headerRow,candidate.filename,candidate.name);
          providers.push(importProvider(candidate.id,candidate.filename+' · '+candidate.name,candidate.mode as WorkspaceImportMode,candidateSheet,candidate.format,candidate.confirmed!==undefined));
        }catch{continue;}
      }
      setActiveDraft(draft??undefined);
      setActive({ id: source.id, mode: source.mode, sheet: prepared, format: source.format, providers });
    } catch (cause) { update(source.id, { error: getErrorMessage(cause, 'No se pudo preparar esta hoja.') }); }
    finally { inFlight.current = false; setBusy(false); }
  }

  function closeReview() {
    const source = sheets.find(sheet => sheet.id === active?.id);
    if ((source?.confirmed === undefined || source.confirmed < source.count) && !window.confirm('Los cambios posteriores al último guardado no se conservarán. Usá «Guardar avance y volver» o descargá los pendientes antes de salir. Los registros confirmados no se borran. ¿Volver a los archivos?')) return;
    setActive(null);
  }

  function removeFile(id: string) {
    const ids=new Set(sheets.filter(sheet=>sheet.fileId===id).map(sheet=>sheet.id));
    if([...ids].some(sourceId=>latest.current.reviews[sourceId]?.uncertain)){setErrors(['Retomá la confirmación pendiente antes de quitar este archivo.']);return;}
    if (!window.confirm('¿Quitar este archivo de la sesión? No se borrará ningún registro ya importado.')) return;
    const nextReviews=Object.fromEntries(Object.entries(latest.current.reviews).filter(([sourceId])=>!ids.has(sourceId)));setReviews(nextReviews);
    setFiles(current => current.filter(item => item.id !== id));
    setSheets(current => current.filter(sheet => sheet.fileId !== id));
  }

  return <section className="space-y-4 rounded-2xl border border-emerald-300 bg-white p-4 text-slate-900 sm:p-5 dark:border-emerald-700 dark:bg-slate-900 dark:text-slate-100" aria-labelledby="workspace-title">
    <header><h2 id="workspace-title" className="text-xl font-bold">Subí tus archivos y elegí qué incorporar</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Podés agregar varios Excel o CSV y seleccionar sus hojas. Te sugerimos destinos por sus encabezados; vos elegís y revisás cada hoja antes de confirmar. No se crean relaciones ni se importa nada automáticamente.</p></header>
    <aside className="space-y-2 rounded-xl border border-sky-400 bg-sky-50 p-3 text-sm text-sky-950 dark:bg-sky-950 dark:text-sky-100">
      <p>Los borradores se guardan por 7 días desde el último guardado, solo en este navegador y equipo. Incluyen copias locales de tus archivos. En equipos compartidos, eliminá el borrador al terminar.</p>
      {available&&<button type="button" disabled={busy||!!active} onClick={restore} className="rounded-lg border px-3 py-2 font-semibold">Retomar borrador del {new Date(available.saved).toLocaleString('es-AR')}</button>}
      <label className="flex gap-2"><input type="checkbox" checked={enabled} disabled={busy||!!active} onChange={event=>{if(event.target.checked&&available&&!window.confirm('¿Reemplazar el borrador guardado por esta sesión?'))return;setEnabled(event.target.checked);}}/>Conservar esta sesión automáticamente en este navegador. Dentro de una revisión, usá «Guardar avance y volver» para conservar correcciones.</label>
      {(saved||available)&&<button type="button" disabled={busy||!!active} className="rounded-lg border px-3 py-2" onClick={async()=>{if(!window.confirm('¿Eliminar el borrador local? No se borrarán registros importados.'))return;try{setEnabled(false);await queue.current.catch(()=>undefined);await deleteImportDraft(key);revision.current=0;setAvailable(null);setSaved(null);setStorageError('');}catch{setStorageError('No se pudo eliminar el borrador. Reintentá.');}}}>Eliminar borrador local</button>}
      {saved&&<p role="status">Último guardado: {new Date(saved).toLocaleString('es-AR')}.</p>}
      {storageError&&<p role="alert">{storageError}</p>}
      {storageError&&<button type="button" disabled={busy||!!active} className="rounded-lg border px-3 py-2" onClick={async()=>{try{await queue.current.catch(()=>undefined);const result=await readImportDraft<WorkspaceDraft>(key);if(result&&!compatibleDraft(result.payload,Number(userId),Number(orgId)))throw Error('Borrador incompatible.');revision.current=result?.saved??0;setAvailable(result);setStorageError('');}catch{setStorageError('El guardado local sigue sin estar disponible. Descargá los pendientes.');}}}>Consultar el borrador guardado</button>}
    </aside>
    <label className="block font-semibold">Agregar archivos<input type="file" multiple accept=".xlsx,.csv" disabled={busy || !!active || !choices.length} className="mt-2 block w-full text-sm" onChange={event => { const incoming = Array.from(event.target.files ?? []); event.target.value = ''; void addFiles(incoming); }} /></label>
    <p className="text-xs text-slate-600 dark:text-slate-300">Hasta 5 archivos, 20 MB en total y 10 MB por archivo. Hasta 500 filas por hoja; galpones: 100 por confirmación. La lectura es local. Activá el borrador para recuperar la sesión al salir o recargar; los registros confirmados permanecen en el servidor.</p>
    {busy && <p role="status">Analizando las hojas y preparando la revisión…</p>}
    {!!errors.length && <ul role="alert" className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
    {sheets.length > 0 && <>
      <section className="space-y-2 rounded-xl border border-sky-300 bg-sky-50 p-3 text-sky-950 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-100">
        <h3 className="font-bold">Orden de preparación de tus hojas</h3>
        <p className="text-sm">Primero los destinos, después sus registros. Este orden no crea datos ni confirma cargas. Si el destino ya existe, podés revisar la hoja directamente y elegirlo. En tambo, los animales solo son necesarios para ordeñes individuales.</p>
        <ol className="list-inside list-decimal text-sm">{orderImportSheets(sheets.filter(sheet=>sheet.selected&&sheet.mode)).map(sheet=><li key={sheet.id}>{sheet.filename} · {sheet.name} → {choices.find(choice=>choice.id===sheet.mode)?.title}{sheet.confirmed!==undefined?' (carga confirmada)':''}</li>)}</ol>
      </section>
      <p role="status" className="text-sm font-semibold">{files.length} archivos · {sheets.filter(sheet => sheet.selected).length} hojas seleccionadas · {sheets.filter(sheet => sheet.confirmed !== undefined).length} hojas con carga confirmada.</p>
      <p className="text-sm text-slate-600 dark:text-slate-300">El plan organiza los destinos seleccionados sin adivinar relaciones por nombres. Las hojas de ayuda o totales se pueden dejar sin seleccionar. Cada carga necesita tu revisión y confirmación.</p>
      {files.map(file => <section key={file.id} className="space-y-3 rounded-xl border border-slate-300 p-3 dark:border-slate-600">
        <header className="flex flex-wrap items-center justify-between gap-2"><h3 className="break-all font-bold">{file.file.name}</h3><button type="button" disabled={busy || !!active} onClick={() => removeFile(file.id)} className="rounded-lg border px-3 py-2 text-sm">Quitar archivo</button></header>
        {sheets.filter(sheet => sheet.fileId === file.id).map(source => {
          const confirmed = source.confirmed !== undefined;
          return <article key={source.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950">
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" disabled={busy || confirmed || !!active} checked={source.selected} onChange={event => update(source.id, { selected: event.target.checked })} />Hoja: {source.name}</label>
            <p className="text-sm">{source.count} registros detectados. {confirmed ? `Se importaron ${source.confirmed}; ${Math.max(0, source.count - source.confirmed!)} quedaron fuera de esa confirmación. Descargá los pendientes desde la revisión.` : 'Todavía no se guardó esta hoja.'}</p>
            {reviews[source.id]&&<p className="text-sm text-sky-800 dark:text-sky-200">{reviews[source.id].uncertain?'Confirmación a verificar: retomá la solicitud original antes de modificar o quitar esta hoja.':'Hay una revisión conservada con sus columnas y correcciones.'}</p>}
            <p className="text-xs text-slate-600 dark:text-slate-300">{source.suggestions.length ? 'Posibles destinos: ' + source.suggestions.map(item => choices.find(choice => choice.id === item.mode)?.title).join(' / ') + '. Revisá cuál corresponde.' : 'No hay una coincidencia clara. Elegí el destino y revisá las columnas; no se descartó el archivo.'}</p>
            <fieldset disabled={busy || confirmed || !!active} className="grid gap-3 sm:grid-cols-3">
              <label className="text-sm">¿Qué contiene esta hoja?<select className="input mt-1 w-full" value={source.mode} onChange={event => update(source.id, { mode: event.target.value as WorkspaceImportMode })}><option value="">Elegir destino</option>{choices.map(choice => <option key={choice.id} value={choice.id}>{choice.title}</option>)}</select></label>
              <label className="text-sm">Fila de encabezados<input className="input mt-1 w-full" type="number" min={1} max={20001} value={source.headerRow} onChange={event => update(source.id, { headerRow: Number(event.target.value) })} /></label>
              <label className="text-sm">Formato de números<select className="input mt-1 w-full" value={source.format} onChange={event => update(source.id, { format: event.target.value as NumberFormat })}><option value="argentina">Argentina: 1.250,50</option><option value="decimal-dot">Punto decimal: 1,250.50</option></select></label>
            </fieldset>
            {source.preview && <details><summary className="cursor-pointer text-sm font-semibold">Ver muestra inicial de la hoja (hasta 3 filas)</summary><div className="mt-2 max-h-48 overflow-auto"><table className="min-w-full text-left text-xs"><thead><tr>{source.preview.headers.map(header => <th key={header} className="border p-2 dark:border-slate-700">{header}</th>)}</tr></thead><tbody>{source.preview.rows.map((row, index) => <tr key={index}>{source.preview!.headers.map(header => <td key={header} className="max-w-64 truncate border p-2 dark:border-slate-700">{String(row[header] ?? '')}</td>)}</tr>)}</tbody></table></div><p className="mt-2 text-xs">La muestra usa el encabezado detectado al agregar el archivo. Al revisar se aplican tus cambios de fila y formato.</p></details>}
            {source.error && <p role="alert" className="text-sm text-red-800 dark:text-red-300">{source.error} Podés ajustar la fila de encabezados y volver a revisar.</p>}
            {!confirmed && <button type="button" disabled={busy || !!active || !source.selected || !source.mode || !Number.isInteger(source.headerRow) || source.headerRow < 1} onClick={() => void review(source)} className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Revisar esta hoja</button>}
            {confirmed&&source.confirmed!<source.count&&reviews[source.id]&&<button type="button" disabled={busy||!!active} onClick={()=>void review(source)} className="rounded-lg border px-3 py-2 font-semibold">Retomar solo los pendientes</button>}
            {!confirmed&&pendingDependencies(source,sheets).length>0&&<p className="text-sm text-amber-900 dark:text-amber-200">Conviene preparar primero: {pendingDependencies(source,sheets).map(sheet=>sheet.filename+' · '+sheet.name).join(', ')}. Si ya registraste los destinos necesarios, podés reutilizarlos en la revisión.</p>}
          </article>;
        })}
      </section>)}
    </>}
    {active && <Suspense fallback={<p role="status">Abriendo el asistente de revisión…</p>}><ImportWorkspaceReview key={active.id} {...active} draft={activeDraft} onCheckpoint={draft=>checkpoint(active.id,draft)} onSaveDraft={draft=>saveReview(active.id,draft)} owner={owner} onClose={closeReview} onComplete={()=>undefined} /></Suspense>}
  </section>;
}
