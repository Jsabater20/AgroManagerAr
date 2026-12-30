import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { parseImportSheet } from '../../lib/importSheet';
import { FileSpreadsheet, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { siembrasApi } from '../../api/siembras.api';
import type { Campania, Campo, CreateSiembraDto, TipoCultivo } from '../../api/types';

type Key = 'campo' | 'lote' | 'cultivo' | 'fecha' | 'densidad' | 'campania' | 'observaciones';
type Row = Record<string, unknown>;
const CAMPOS: Array<{ id: Key; label: string; aliases: string[] }> = [
  { id: 'campo', label: 'Campo', aliases: ['campo', 'establecimiento'] },
  { id: 'lote', label: 'Lote', aliases: ['lote', 'potrero', 'cuadro'] },
  { id: 'cultivo', label: 'Cultivo', aliases: ['cultivo', 'grano', 'especie'] },
  { id: 'fecha', label: 'Fecha de siembra', aliases: ['fecha', 'fecha siembra', 'siembra'] },
  { id: 'densidad', label: 'Densidad', aliases: ['densidad', 'semillas por hectarea', 'kg ha'] },
  { id: 'campania', label: 'Campaña', aliases: ['campania', 'campana', 'ciclo'] },
  { id: 'observaciones', label: 'Observaciones', aliases: ['observaciones', 'notas'] },
];
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const cell = (row: Row, key?: string) => key ? String(row[key] ?? '').trim() : '';

export default function SiembrasImportModal({ onClose, campos, cultivos, campanias }: { onClose: () => void; campos: Campo[]; cultivos: TipoCultivo[]; campanias: Campania[] }) {
  const queryClient = useQueryClient();
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [mapping, setMapping] = useState<Partial<Record<Key, string>>>({});
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const lotes = campos.flatMap((campo) => (campo.lotes ?? []).map((lote) => ({ ...lote, campoNombre: campo.nombre })));
  const parsed = useMemo(() => rows.map((row) => ({
    campo: cell(row, mapping.campo), lote: cell(row, mapping.lote), cultivo: cell(row, mapping.cultivo), fecha: cell(row, mapping.fecha),
    densidad: cell(row, mapping.densidad), campania: cell(row, mapping.campania), observaciones: cell(row, mapping.observaciones),
  })), [rows, mapping]);
  const matches = (list: Array<{ id: number; nombre: string }>, value: string) => list.find((item) => normalize(item.nombre) === normalize(value));
  const issue = (row: (typeof parsed)[number]) => {
    const lotesCoincidentes = lotes.filter((item) => normalize(item.nombre) === normalize(row.lote) && (!row.campo || normalize(item.campoNombre) === normalize(row.campo)));
    if (lotesCoincidentes.length !== 1) return lotesCoincidentes.length ? 'El lote coincide en más de un campo; indicá el campo' : 'No se encontró el lote';
    if (!matches(cultivos, row.cultivo)) return 'Tipo de cultivo no disponible';
    const date = new Date(row.fecha);
    if (!row.fecha || Number.isNaN(date.getTime())) return 'Fecha inválida';
    const campania = row.campania ? campanias.find((item) => normalize(item.nombre) === normalize(row.campania)) : undefined;
    if (row.campania && !campania) return 'Campaña no disponible';
    if (campania && (date < new Date(campania.fechaInicio) || (campania.fechaFin && date > new Date(campania.fechaFin)))) return 'Fecha fuera del período de campaña';
    if (row.densidad && (!Number.isFinite(Number(row.densidad.replace(',', '.'))) || Number(row.densidad.replace(',', '.')) < 0)) return 'Densidad inválida';
    return '';
  };
  async function load(file?: File) {
    if (!file) return; setRows([]);
    setError(''); setBusy(true);
    try {
      if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Elegí un archivo Excel .xlsx o CSV.');
      if (file.size > 10 * 1024 * 1024) throw new Error('El archivo no puede superar 10 MB.');
      const book = XLSX.read(await file.arrayBuffer(), { cellDates: true, raw: true });
      const data = parseImportSheet<Row>(book.Sheets[book.SheetNames[0]]);
      if (!data.length) throw new Error('No encontramos registros en la primera hoja.');
      const columns = Object.keys(data[0]);
      const next: Partial<Record<Key, string>> = {};
      CAMPOS.forEach((field) => { const found = columns.find((column) => [field.id, ...field.aliases].some((alias) => normalize(alias) === normalize(column))); if (found) next[field.id] = found; });
      setHeaders(columns); setRows(data); setMapping(next); setFileName(file.name);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo leer la planilla.'); }
    finally { setBusy(false); }
  }
  async function confirm() {
    const bad = parsed.findIndex((row) => issue(row));
    if (bad >= 0) { toast.error(`Revisá la fila ${bad + 1}: ${issue(parsed[bad])}.`); return; }
    setBusy(true);
    try {
      const payload: CreateSiembraDto[] = parsed.map((row) => ({
        loteId: lotes.find((item) => normalize(item.nombre) === normalize(row.lote) && (!row.campo || normalize(item.campoNombre) === normalize(row.campo)))!.id,
        tipoCultivoId: matches(cultivos, row.cultivo)!.id,
        fechaSiembra: new Date(row.fecha).toISOString(),
        densidad: row.densidad ? Number(row.densidad.replace(',', '.')) : undefined,
        observaciones: row.observaciones || undefined,
        campaniaId: row.campania ? campanias.find((item) => normalize(item.nombre) === normalize(row.campania))!.id : undefined,
      }));
      const saved = await siembrasApi.importar(payload);
      setResult(saved.importadas);
      await queryClient.invalidateQueries({ queryKey: ['siembras'] });
      toast.success(`Se importaron ${saved.importadas} siembras.`);
    } catch (cause) { toast.error((cause as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'No se pudieron importar las siembras.'); }
    finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Importar siembras"><section className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
    <header className="flex justify-between border-b border-slate-200 p-5 dark:border-slate-700"><div><h2 className="text-xl font-bold text-slate-900 dark:text-white">Importar siembras</h2><p className="text-sm text-slate-600 dark:text-slate-300">Vinculá cada fila con un lote, cultivo y campaña disponibles.</p></div><button onClick={onClose} aria-label="Cerrar"><X /></button></header>
    <main className="overflow-auto p-5">{result !== null ? <div className="rounded-xl bg-emerald-50 p-6 text-center dark:bg-emerald-950/40"><p className="text-3xl font-bold text-emerald-700">{result}</p><p className="font-semibold text-slate-900 dark:text-white">Siembras importadas</p></div> : <>
      <label className="flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50 p-5 text-center dark:bg-emerald-950/30"><Upload /><b>{busy ? 'Procesando…' : fileName || 'Elegir archivo Excel o CSV'}</b><span className="text-xs text-slate-500">Máximo 10 MB y 500 filas por importación</span><input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(event) => void load(event.target.files?.[0])} /></label>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {!!headers.length && <><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{CAMPOS.map((field) => <label key={field.id} className="text-sm text-slate-700 dark:text-slate-200">{field.label}<select className="input mt-1 w-full" value={mapping[field.id] ?? ''} onChange={(event) => setMapping((prev) => ({ ...prev, [field.id]: event.target.value || undefined }))}><option value="">No usar columna</option>{headers.map((header) => <option key={header}>{header}</option>)}</select></label>)}</div>
      <p className="mt-4 text-sm text-slate-600 dark:text-slate-300"><FileSpreadsheet size={15} className="mr-1 inline" />{parsed.length} filas leídas; se importarán si todas son válidas.</p>
      <div className="mt-2 overflow-auto rounded-lg border border-slate-200 dark:border-slate-700"><table className="min-w-full text-left text-xs"><thead><tr>{['Campo', 'Lote', 'Cultivo', 'Fecha', 'Campaña', 'Validación'].map((label) => <th key={label} className="p-2">{label}</th>)}</tr></thead><tbody>{parsed.slice(0, 30).map((row, i) => <tr key={i} className="border-t border-slate-200 dark:border-slate-700"><td className="p-2">{row.campo || '—'}</td><td className="p-2">{row.lote}</td><td className="p-2">{row.cultivo}</td><td className="p-2">{row.fecha}</td><td className="p-2">{row.campania || '—'}</td><td className="p-2">{issue(row) || 'Lista'}</td></tr>)}</tbody></table></div><p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">Solo se importan campos guardados por AgroManager: fecha, densidad, observaciones, campaña, campo, lote y cultivo. Las columnas agronómicas adicionales deben resolverse antes de poder importarlas.</p></>}
    </>}</main>
    <footer className="flex justify-end gap-2 border-t border-slate-200 p-4 dark:border-slate-700"><button onClick={onClose} className="rounded-lg border px-4 py-2 text-sm">{result !== null ? 'Listo' : 'Cerrar'}</button>{!!rows.length && result === null && <button disabled={busy || parsed.some((row) => Boolean(issue(row)))} onClick={() => void confirm()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Importando…' : `Importar ${rows.length} siembras`}</button>}</footer>
  </section></div>;
}
