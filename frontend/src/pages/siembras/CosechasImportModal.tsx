import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { parseImportSheet } from '../../lib/importSheet';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { siembrasApi } from '../../api/siembras.api';
import type { Siembra } from '../../api/types';

type Key = 'campo' | 'lote' | 'cultivo' | 'fechaSiembra' | 'fechaCosecha' | 'kgHa' | 'totalKg' | 'humedad' | 'observaciones';
type Row = Record<string, unknown>;
const fields: Array<{ id: Key; label: string; aliases: string[] }> = [
  { id: 'campo', label: 'Campo', aliases: ['campo', 'establecimiento'] }, { id: 'lote', label: 'Lote', aliases: ['lote', 'potrero'] },
  { id: 'cultivo', label: 'Cultivo', aliases: ['cultivo', 'grano'] }, { id: 'fechaSiembra', label: 'Fecha de siembra', aliases: ['fecha siembra', 'campaña de siembra'] },
  { id: 'fechaCosecha', label: 'Fecha de cosecha', aliases: ['fecha cosecha', 'cosecha', 'fecha'] }, { id: 'kgHa', label: 'Rendimiento kg/ha', aliases: ['rendimiento kg ha', 'kg ha', 'rinde'] },
  { id: 'totalKg', label: 'Total kg', aliases: ['total kg', 'kg totales', 'produccion'] }, { id: 'humedad', label: 'Humedad', aliases: ['humedad'] },
  { id: 'observaciones', label: 'Observaciones', aliases: ['observaciones', 'notas'] },
];
const norm = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const val = (row: Row, key?: string) => key ? String(row[key] ?? '').trim() : '';

export default function CosechasImportModal({ siembras, onClose }: { siembras: Siembra[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [headers, setHeaders] = useState<string[]>([]); const [rows, setRows] = useState<Row[]>([]);
  const [map, setMap] = useState<Partial<Record<Key, string>>>({}); const [file, setFile] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState<number | null>(null);
  const data = useMemo(() => rows.map((row) => Object.fromEntries(fields.map((field) => [field.id, val(row, map[field.id])])) as Record<Key, string>), [rows, map]);
  const siembraFor = (row: Record<Key, string>) => siembras.filter((s) => norm(s.lote?.nombre ?? '') === norm(row.lote) && norm(s.tipoCultivo?.nombre ?? '') === norm(row.cultivo) && (!row.campo || norm(s.lote?.campo?.nombre ?? '') === norm(row.campo)) && (!row.fechaSiembra || new Date(s.fechaSiembra).toISOString().slice(0, 10) === new Date(row.fechaSiembra).toISOString().slice(0, 10)));
  const issue = (row: Record<Key, string>) => {
    const matches = siembraFor(row); if (matches.length !== 1) return matches.length ? 'La siembra es ambigua; agregá campo y fecha de siembra' : 'No se encontró la siembra';
    const harvest = new Date(row.fechaCosecha); if (!row.fechaCosecha || Number.isNaN(harvest.getTime())) return 'Fecha inválida';
    if (harvest < new Date(matches[0].fechaSiembra)) return 'Cosecha anterior a la siembra';
    for (const key of ['kgHa', 'totalKg', 'humedad'] as const) if (row[key] && (!Number.isFinite(Number(row[key].replace(',', '.'))) || Number(row[key].replace(',', '.')) < 0)) return `${key} inválido`;
    if (!row.kgHa || !row.totalKg) return 'Faltan rendimiento o total de kg';
    return '';
  };
  async function load(upload?: File) { if (!upload) return; setError(''); try {
    if (!/\.(xlsx|csv)$/i.test(upload.name)) throw new Error('Elegí un archivo Excel o CSV.');
    if (upload.size > 10 * 1024 * 1024) throw new Error('El archivo no puede superar 10 MB.');
    const workbook = XLSX.read(await upload.arrayBuffer(), { cellDates: true, raw: true }); const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const parsed = parseImportSheet<Row>(sheet); if (!parsed.length) throw new Error('No hay filas para importar.');
    const columns = Object.keys(parsed[0]); const next: Partial<Record<Key, string>> = {};
    fields.forEach((field) => { const found = columns.find((column) => [field.id, ...field.aliases].some((alias) => norm(alias) === norm(column))); if (found) next[field.id] = found; });
    setHeaders(columns); setRows(parsed); setMap(next); setFile(upload.name);
  } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo leer el archivo.'); } }
  async function submit() { const bad = data.findIndex((row) => issue(row)); if (bad >= 0) { toast.error(`Revisá la fila ${bad + 1}: ${issue(data[bad])}.`); return; }
    setBusy(true); try { const payload = data.map((row) => ({ siembraId: siembraFor(row)[0].id, fechaCosecha: new Date(row.fechaCosecha).toISOString(), rendimientoKgHa: Number(row.kgHa.replace(',', '.')), totalKg: Number(row.totalKg.replace(',', '.')), humedad: row.humedad ? Number(row.humedad.replace(',', '.')) : undefined, observaciones: row.observaciones || undefined }));
      const result = await siembrasApi.importarCosechas(payload); setDone(result.importadas); await queryClient.invalidateQueries({ queryKey: ['siembras'] }); toast.success(`Se importaron ${result.importadas} cosechas.`);
    } catch (cause) { toast.error((cause as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'No se pudieron importar las cosechas.'); } finally { setBusy(false); } }
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true"><section className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl bg-white dark:bg-slate-900"><header className="flex justify-between border-b p-5 dark:border-slate-700"><div><h2 className="text-xl font-bold text-slate-900 dark:text-white">Importar cosechas</h2><p className="text-sm text-slate-600 dark:text-slate-300">Cada fila debe corresponder a una siembra existente.</p></div><button onClick={onClose}>Cerrar</button></header><main className="overflow-auto p-5">{done !== null ? <p className="p-8 text-center text-lg font-bold text-emerald-700">Se importaron {done} cosechas.</p> : <><label className="block rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50 p-5 text-center dark:bg-emerald-950/30">{file || 'Elegir Excel o CSV'}<input type="file" accept=".xlsx,.csv" className="mt-2 block w-full" onChange={(e) => void load(e.target.files?.[0])} /></label>{error && <p className="mt-2 text-sm text-red-700">{error}</p>}{!!headers.length && <><div className="mt-4 grid gap-3 sm:grid-cols-3">{fields.map((field) => <label key={field.id} className="text-sm">{field.label}<select className="input mt-1 w-full" value={map[field.id] ?? ''} onChange={(e) => setMap((prev) => ({ ...prev, [field.id]: e.target.value || undefined }))}><option value="">No usar</option>{headers.map((header) => <option key={header}>{header}</option>)}</select></label>)}</div><p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{data.length} filas · se requiere lote/cultivo (y campo/fecha si la siembra coincide con más de una).</p><div className="mt-2 overflow-auto"><table className="min-w-full text-left text-xs"><thead><tr>{['Campo', 'Lote', 'Cultivo', 'Siembra', 'Cosecha', 'kg/ha', 'Total kg', 'Revisión'].map((head) => <th key={head} className="p-2">{head}</th>)}</tr></thead><tbody>{data.slice(0, 30).map((row, i) => <tr key={i} className="border-t dark:border-slate-700"><td className="p-2">{row.campo}</td><td className="p-2">{row.lote}</td><td className="p-2">{row.cultivo}</td><td className="p-2">{row.fechaSiembra}</td><td className="p-2">{row.fechaCosecha}</td><td className="p-2">{row.kgHa}</td><td className="p-2">{row.totalKg}</td><td className="p-2">{issue(row) || 'Lista'}</td></tr>)}</tbody></table></div></>}</>}</main><footer className="flex justify-end gap-2 border-t p-4 dark:border-slate-700"><button onClick={onClose} className="rounded-lg border px-4 py-2">Cerrar</button>{!!rows.length && done === null && <button onClick={() => void submit()} disabled={busy || data.some((row) => Boolean(issue(row)))} className="rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">{busy ? 'Importando…' : `Importar ${rows.length} cosechas`}</button>}</footer></section></div>;
}
