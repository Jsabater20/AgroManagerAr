import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { parseImportSheet } from '../../lib/importSheet';
import toast from 'react-hot-toast';
import { maquinariasApi } from '../../api/maquinarias.api';
import type { CreateMaquinariaDto, Maquinaria } from '../../api/types';

type FieldKey = 'nombre' | 'tipo' | 'marca' | 'modelo' | 'anio' | 'patente' | 'estado' | 'horasUso' | 'seguroVencimiento' | 'vtvVencimiento' | 'observaciones';
type Row = Record<string, unknown>;
const fields: Array<{ key: FieldKey; aliases: string[]; required?: boolean }> = [
  { key: 'nombre', aliases: ['nombre', 'equipo', 'maquinaria'], required: true },
  { key: 'tipo', aliases: ['tipo', 'categoria'], required: true },
  { key: 'marca', aliases: ['marca'] }, { key: 'modelo', aliases: ['modelo'] },
  { key: 'anio', aliases: ['anio', 'año'] }, { key: 'patente', aliases: ['patente', 'dominio'] },
  { key: 'estado', aliases: ['estado'] }, { key: 'horasUso', aliases: ['horas uso', 'horometro'] },
  { key: 'seguroVencimiento', aliases: ['seguro vencimiento', 'vencimiento seguro'] },
  { key: 'vtvVencimiento', aliases: ['vtv vencimiento', 'vencimiento vtv'] },
  { key: 'observaciones', aliases: ['observaciones', 'notas'] },
];
const norm = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const enumValue = (value: string, allowed: string[]) => allowed.find((item) => norm(item) === norm(value).replace(/\s+/g, '_'));
const types = ['TRACTOR', 'SEMBRADORA', 'PULVERIZADORA', 'COSECHADORA', 'CAMIONETA', 'MIXER', 'ACOPLADO', 'TOLVA', 'HERRAMIENTA', 'OTRO'];
const states = ['OPERATIVA', 'EN_MANTENIMIENTO', 'FUERA_DE_SERVICIO'];

export default function MaquinariasImportModal({ existing, onClose }: { existing: Maquinaria[]; onClose: () => void }) {
  const client = useQueryClient();
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [mapping, setMapping] = useState<Partial<Record<FieldKey, string>>>({});
  const [filename, setFilename] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const data = useMemo(() => rows.map((row) => Object.fromEntries(fields.map(({ key }) => [key, mapping[key] ? String(row[mapping[key]!] ?? '').trim() : ''])) as Record<FieldKey, string>), [rows, mapping]);
  const problem = (row: Record<FieldKey, string>) => {
    if (!row.nombre) return 'Falta nombre';
    if (!enumValue(row.tipo, types)) return 'Tipo no reconocido';
    if (existing.some((item) => norm(item.nombre) === norm(row.nombre))) return 'Nombre ya registrado';
    if (row.patente && existing.some((item) => item.patente && norm(item.patente) === norm(row.patente))) return 'Patente ya registrada';
    if (row.anio && (!/^\d{4}$/.test(row.anio) || Number(row.anio) < 1900 || Number(row.anio) > new Date().getFullYear() + 1)) return 'Año inválido';
    if (row.horasUso && (!Number.isFinite(Number(row.horasUso.replace(',', '.'))) || Number(row.horasUso.replace(',', '.')) < 0)) return 'Horas de uso inválidas';
    if (row.estado && !enumValue(row.estado, states)) return 'Estado no reconocido';
    for (const value of [row.seguroVencimiento, row.vtvVencimiento]) if (value && Number.isNaN(new Date(value).getTime())) return 'Fecha inválida; usá AAAA-MM-DD';
    return '';
  };
  async function readFile(file?: File) {
    if (!file) return; setRows([]);
    try {
      setError('');
      if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Seleccioná un archivo .xlsx o .csv.');
      if (file.size > 10 * 1024 * 1024) throw new Error('El archivo supera 10 MB.');
      const workbook = XLSX.read(await file.arrayBuffer(), { cellDates: true, raw: true });
      const parsed = parseImportSheet<Row>(workbook.Sheets[workbook.SheetNames[0]]);
      if (!parsed.length) throw new Error('La planilla no tiene registros.');
      if (parsed.length > 500) throw new Error('La planilla supera el máximo de 500 filas. Dividila en archivos más pequeños.');
      const columns = Object.keys(parsed[0]);
      const next: Partial<Record<FieldKey, string>> = {};
      fields.forEach(({ key, aliases }) => { const found = columns.find((column) => [key, ...aliases].some((alias) => norm(alias) === norm(column))); if (found) next[key] = found; });
      setHeaders(columns); setRows(parsed); setMapping(next); setFilename(file.name);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo leer el archivo.'); }
  }
  async function importRows() {
    const invalid = data.findIndex((row) => problem(row));
    if (invalid >= 0) { toast.error(`Fila ${invalid + 2}: ${problem(data[invalid])}.`); return; }
    const normalized = data.map((row): CreateMaquinariaDto => ({ nombre: row.nombre, tipo: enumValue(row.tipo, types) as CreateMaquinariaDto['tipo'], marca: row.marca || undefined, modelo: row.modelo || undefined, anio: row.anio ? Number(row.anio) : undefined, patente: row.patente || undefined, estado: row.estado ? enumValue(row.estado, states) as CreateMaquinariaDto['estado'] : undefined, horasUso: row.horasUso ? Number(row.horasUso.replace(',', '.')) : undefined, seguroVencimiento: row.seguroVencimiento || undefined, vtvVencimiento: row.vtvVencimiento || undefined, observaciones: row.observaciones || undefined }));
    setBusy(true);
    try { const response = await maquinariasApi.importar(normalized); setResult(response.importados); await client.invalidateQueries({ queryKey: ['maquinarias'] }); toast.success(`Se importaron ${response.importados} maquinarias.`); }
    catch (cause) { toast.error((cause as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'No se pudo completar la importación.'); }
    finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true"><section className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl bg-white dark:bg-slate-900"><header className="flex items-start justify-between gap-3 border-b p-5 dark:border-slate-700"><div><h2 className="text-xl font-bold text-slate-900 dark:text-white">Importar maquinarias</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Cargá el inventario desde Excel o CSV. Los mantenimientos y gastos se importan por separado.</p></div><button type="button" onClick={onClose} className="text-sm">Cerrar</button></header><main className="overflow-auto p-5">{result !== null ? <p className="p-8 text-center font-semibold text-emerald-700">Se importaron {result} maquinarias.</p> : <><label className="block rounded-xl border-2 border-dashed border-green-300 bg-green-50 p-5 text-center text-sm text-gray-700 dark:bg-green-950/20 dark:text-gray-200">{filename || 'Elegir una planilla .xlsx o .csv'}<input className="mt-2 block w-full" type="file" accept=".xlsx,.csv" onChange={(event) => void readFile(event.target.files?.[0])} /></label>{error && <p className="mt-3 text-sm text-red-600">{error}</p>}{headers.length > 0 && <><div className="mt-4 grid gap-3 sm:grid-cols-3">{fields.map(({ key, required }) => <label key={key} className="text-xs font-medium text-gray-700 dark:text-gray-200">{key}{required ? ' *' : ' (opcional)'}<select className="input mt-1 w-full" value={mapping[key] ?? ''} onChange={(event) => setMapping((current) => ({ ...current, [key]: event.target.value || undefined }))}><option value="">No asignar</option>{headers.map((header) => <option key={header} value={header}>{header}</option>)}</select></label>)}</div><p className="my-3 text-sm text-gray-600 dark:text-gray-300">{rows.length} filas · vista previa de hasta 30. Los duplicados o datos incorrectos impiden confirmar.</p><div className="overflow-auto"><table className="min-w-full text-left text-xs"><thead><tr>{fields.slice(0, 7).map(({ key }) => <th className="p-2" key={key}>{key}</th>)}<th className="p-2">Revisión</th></tr></thead><tbody>{data.slice(0, 30).map((row, index) => <tr key={index} className="border-t dark:border-slate-700">{fields.slice(0, 7).map(({ key }) => <td className="p-2" key={key}>{row[key]}</td>)}<td className="p-2">{problem(row) || 'Lista'}</td></tr>)}</tbody></table></div></>}</>}</main><footer className="flex justify-end gap-2 border-t p-4 dark:border-slate-700"><button type="button" onClick={onClose} className="rounded-lg border px-4 py-2">{result === null ? 'Cancelar' : 'Listo'}</button>{rows.length > 0 && result === null && <button type="button" onClick={() => void importRows()} disabled={busy || data.some((row) => Boolean(problem(row)))} className="rounded-lg bg-green-600 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? 'Importando…' : `Importar ${rows.length}`}</button>}</footer></section></div>;
}
