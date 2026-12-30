import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { parseImportSheet } from '../../lib/importSheet';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { insumosApi } from '../../api/insumos.api';
import type { CreateInsumoDto, Insumo, TipoInsumo } from '../../api/types';

type Key = 'nombre' | 'tipo' | 'unidad' | 'descripcion';
type Row = Record<string, unknown>;
const fields: Array<{ id: Key; aliases: string[] }> = [
  { id: 'nombre', aliases: ['nombre', 'insumo', 'producto'] }, { id: 'tipo', aliases: ['tipo', 'categoria', 'rubro'] },
  { id: 'unidad', aliases: ['unidad', 'medida', 'presentacion'] }, { id: 'descripcion', aliases: ['descripcion', 'detalle', 'observaciones'] },
];
const TYPES: Record<string, TipoInsumo> = { fertilizante: 'FERTILIZANTE', herbicida: 'HERBICIDA', fungicida: 'FUNGICIDA', insecticida: 'INSECTICIDA', semilla: 'SEMILLA', semillas: 'SEMILLA', otro: 'OTRO', otros: 'OTRO' };
const norm = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const value = (row: Row, key?: string) => key ? String(row[key] ?? '').trim() : '';

export default function InsumosImportModal({ existing, onClose }: { existing: Insumo[]; onClose: () => void }) {
  const queryClient = useQueryClient(); const [headers, setHeaders] = useState<string[]>([]); const [rows, setRows] = useState<Row[]>([]);
  const [mapping, setMapping] = useState<Partial<Record<Key, string>>>({}); const [filename, setFilename] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState<number | null>(null);
  const data = useMemo(() => rows.map((row) => ({ nombre: value(row, mapping.nombre), tipo: value(row, mapping.tipo), unidad: value(row, mapping.unidad), descripcion: value(row, mapping.descripcion) })), [rows, mapping]);
  const resolveType = (raw: string) => TYPES[norm(raw)];
  const issue = (row: (typeof data)[number]) => !row.nombre ? 'Falta nombre' : !resolveType(row.tipo) ? 'Tipo no reconocido' : !row.unidad ? 'Falta unidad' : existing.some((item) => norm(item.nombre) === norm(row.nombre)) ? 'Ya existe en la organización' : '';
  async function load(file?: File) { if (!file) return; setRows([]); setError(''); try {
    if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Elegí un archivo Excel o CSV.'); if (file.size > 10 * 1024 * 1024) throw new Error('El archivo supera 10 MB.');
    const book = XLSX.read(await file.arrayBuffer(), { cellDates: true, raw: true }); const parsed = parseImportSheet<Row>(book.Sheets[book.SheetNames[0]]); if (!parsed.length) throw new Error('No hay filas para importar.');
    const columns = Object.keys(parsed[0]); const next: Partial<Record<Key, string>> = {}; fields.forEach((field) => { const match = columns.find((column) => [field.id, ...field.aliases].some((alias) => norm(alias) === norm(column))); if (match) next[field.id] = match; });
    setHeaders(columns); setRows(parsed); setMapping(next); setFilename(file.name);
  } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo leer el archivo.'); } }
  async function submit() { const repeated = new Set<string>(); for (const row of data) { const key = norm(row.nombre); if (repeated.has(key)) { toast.error(`Nombre repetido en la planilla: ${row.nombre}`); return; } repeated.add(key); }
    const invalid = data.findIndex((row) => issue(row)); if (invalid >= 0) { toast.error(`Fila ${invalid + 1}: ${issue(data[invalid])}.`); return; }
    setBusy(true); try { const payload: CreateInsumoDto[] = data.map((row) => ({ nombre: row.nombre, tipo: resolveType(row.tipo)!, unidad: row.unidad, descripcion: row.descripcion || undefined })); const result = await insumosApi.importar(payload); setDone(result.importados); await queryClient.invalidateQueries({ queryKey: ['insumos'] }); toast.success(`Se importaron ${result.importados} insumos.`); }
    catch (cause) { toast.error((cause as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'No se pudieron importar los insumos.'); } finally { setBusy(false); } }
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true"><section className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white dark:bg-slate-900"><header className="flex justify-between border-b p-5 dark:border-slate-700"><div><h2 className="text-xl font-bold text-slate-900 dark:text-white">Importar insumos</h2><p className="text-sm text-slate-600 dark:text-slate-300">Cada insumo necesita nombre, tipo y unidad. No se duplican los nombres existentes.</p></div><button onClick={onClose}>Cerrar</button></header><main className="overflow-auto p-5">{done !== null ? <p className="p-8 text-center text-lg font-bold text-emerald-700">Se importaron {done} insumos.</p> : <><label className="block rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50 p-5 text-center dark:bg-emerald-950/30">{filename || 'Seleccionar Excel o CSV'}<input type="file" accept=".xlsx,.csv" className="mt-2 block w-full" onChange={(event) => void load(event.target.files?.[0])} /></label>{error && <p className="mt-2 text-red-700">{error}</p>}{headers.length > 0 && <><div className="mt-4 grid gap-3 sm:grid-cols-2">{fields.map((field) => <label key={field.id} className="text-sm">{field.id}<select className="input mt-1 w-full" value={mapping[field.id] ?? ''} onChange={(event) => setMapping((prev) => ({ ...prev, [field.id]: event.target.value || undefined }))}><option value="">No usar</option>{headers.map((header) => <option key={header}>{header}</option>)}</select></label>)}</div><p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{data.length} filas; se mostrarán las primeras 30.</p><div className="mt-2 overflow-auto"><table className="min-w-full text-left text-xs"><thead><tr>{['Nombre', 'Tipo', 'Unidad', 'Revisión'].map((item) => <th key={item} className="p-2">{item}</th>)}</tr></thead><tbody>{data.slice(0, 30).map((row, i) => <tr key={i} className="border-t dark:border-slate-700"><td className="p-2">{row.nombre}</td><td className="p-2">{row.tipo}</td><td className="p-2">{row.unidad}</td><td className="p-2">{issue(row) || 'Lista'}</td></tr>)}</tbody></table></div></>}</>}</main><footer className="flex justify-end gap-2 border-t p-4 dark:border-slate-700"><button onClick={onClose} className="rounded-lg border px-4 py-2">{done !== null ? 'Listo' : 'Cerrar'}</button>{rows.length > 0 && done === null && <button disabled={busy || data.some((row) => Boolean(issue(row)))} onClick={() => void submit()} className="rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">{busy ? 'Importando…' : `Importar ${rows.length}`}</button>}</footer></section></div>;
}
