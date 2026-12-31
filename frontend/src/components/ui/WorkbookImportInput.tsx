import { useRef, useState } from 'react';
import type { WorkBook } from 'xlsx';
import { prepareImportSheet, readImportWorkbook, suggestHeaderRow } from '../../lib/flexibleImport';
import type { ImportField, NumberFormat, PreparedSheet } from '../../lib/flexibleImport';

export default function WorkbookImportInput({ fields, disabled, onReset, onPrepared }: {
  fields: ImportField[];
  disabled?: boolean;
  onReset: () => void;
  onPrepared: (sheet: PreparedSheet, format: NumberFormat) => void;
}) {
  const [book,setBook]=useState<WorkBook|null>(null);
  const [sheet,setSheet]=useState('');
  const [header,setHeader]=useState(1);
  const [format,setFormat]=useState<NumberFormat>('argentina');
  const [filename,setFilename]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const sequence=useRef(0);
  async function load(file?: File) {
    if(!file) return;
    const request=++sequence.current;
    onReset(); setBook(null); setError(''); setBusy(true); setFilename(file.name);
    try {
      if(file.size>10*1024*1024) throw Error('El archivo supera 10 MB.');
      const workbook=readImportWorkbook(await file.arrayBuffer(),file.name);
      if(request!==sequence.current) return;
      setBook(workbook);setSheet(workbook.SheetNames[0]);setHeader(suggestHeaderRow(workbook.Sheets[workbook.SheetNames[0]],fields));
    } catch(cause) { if(request===sequence.current) setError(cause instanceof Error?cause.message:'No se pudo leer el archivo.'); }
    finally { if(request===sequence.current)setBusy(false); }
  }
  function selectSheet(value: string) {
    onReset();setError('');setSheet(value);
    if(book)setHeader(suggestHeaderRow(book.Sheets[value],fields));
  }
  function prepare() {
    if(!book)return;
    onReset();setError('');
    try { onPrepared({...prepareImportSheet(book.Sheets[sheet],header),origen:{archivo:filename.slice(0,240),hoja:sheet.slice(0,100)}},format); }
    catch(cause) { setError(cause instanceof Error?cause.message:'No se pudo interpretar la hoja.'); }
  }
  return <section className="space-y-3 rounded-xl border border-slate-300 bg-slate-50 p-4 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
    <label className="block text-sm font-semibold">Elegí tu Excel o CSV<input disabled={disabled||busy} type="file" accept=".xlsx,.csv" className="mt-2 block w-full text-sm" onChange={event=>void load(event.target.files?.[0])}/></label>
    <p className="text-xs">{busy?'Leyendo archivo…':filename||'Hasta 10 MB y 500 registros por hoja.'}</p>
    {book&&<><details open={book.SheetNames.length>1||undefined}><summary className="cursor-pointer text-sm font-semibold">Hoja: {sheet} · Revisar opciones</summary><div className="mt-3 grid gap-3 sm:grid-cols-3">
      <label className="text-sm">2. Hoja a importar<select className="input mt-1 w-full" disabled={disabled} value={sheet} onChange={event=>selectSheet(event.target.value)}>{book.SheetNames.map(name=><option key={name}>{name}</option>)}</select></label>
      <label className="text-sm">Fila de encabezados<input disabled={disabled} className="input mt-1 w-full" type="number" min={1} max={20001} value={header} onChange={event=>{onReset();setHeader(Number(event.target.value));}}/></label>
      <label className="text-sm">Números escritos como texto<select disabled={disabled} className="input mt-1 w-full" value={format} onChange={event=>{onReset();setFormat(event.target.value as NumberFormat);}}><option value="argentina">Argentina: 1.250,50</option><option value="decimal-dot">Punto decimal: 1,250.50</option></select></label>
    </div><p className="mt-2 text-xs">Se detectaron los encabezados. Podés corregirlos aquí. No se ejecutan fórmulas ni se completan datos desconocidos.</p></details>
    <button type="button" disabled={disabled||!header} onClick={prepare} className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Usar esta hoja y revisar columnas</button></>}
    {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
  </section>;
}
