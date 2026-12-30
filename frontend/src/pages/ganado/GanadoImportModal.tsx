import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { parseImportSheet } from '../../lib/importSheet';
import { FileSpreadsheet, Upload, X } from 'lucide-react';
import type { Animal, LoteGanadero } from '../../api/types';
import { ganadoApi } from '../../api/ganado.api';
import toast from 'react-hot-toast';

type CampoImportacion = 'nombre' | 'caravana' | 'especie' | 'sexo' | 'categoria' | 'peso' | 'fechaNacimiento' | 'observaciones' | 'lote';
type Fila = Record<string, unknown>;

const CAMPOS: { id: CampoImportacion; label: string; aliases: string[] }[] = [
  { id: 'nombre', label: 'Nombre / identificación', aliases: ['nombre', 'identificacion', 'animal', 'id'] },
  { id: 'caravana', label: 'Caravana', aliases: ['caravana', 'arete', 'chapeta', 'crotal', 'rp'] },
  { id: 'especie', label: 'Especie', aliases: ['especie', 'tipo de animal'] },
  { id: 'sexo', label: 'Sexo', aliases: ['sexo', 'genero'] },
  { id: 'categoria', label: 'Categoría', aliases: ['categoria', 'clase'] },
  { id: 'peso', label: 'Peso (kg)', aliases: ['peso', 'peso kg', 'kg'] },
  { id: 'fechaNacimiento', label: 'Fecha de nacimiento', aliases: ['fecha de nacimiento', 'nacimiento', 'fecha nac'] },
  { id: 'observaciones', label: 'Observaciones', aliases: ['observaciones', 'notas', 'comentarios'] },
  { id: 'lote', label: 'Rodeo / lote', aliases: ['rodeo', 'lote ganadero', 'lote', 'grupo'] },
];

const ESPECIE_ALIASES: Record<string, string> = { bovina: 'BOVINO', vacuno: 'BOVINO', vacunos: 'BOVINO', porcino: 'PORCINO', equino: 'EQUINO', ovino: 'OVINO', caprino: 'CAPRINO', aviar: 'AVIAR', gallina: 'AVIAR' };
const SEXO_ALIASES: Record<string, string> = { macho: 'MACHO', hembra: 'HEMBRA', m: 'MACHO', h: 'HEMBRA', f: 'HEMBRA' };

function normalizar(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[_-]+/g, ' ');
}

function enumValor(raw: string, aliases: Record<string, string>) {
  const key = normalizar(raw).replace(/\s/g, '');
  return aliases[key] ?? raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, '_');
}

function detectar(headers: string[]) {
  const mapping: Partial<Record<CampoImportacion, string>> = {};
  for (const field of CAMPOS) {
    const match = headers.find((header) => [field.id, ...field.aliases].some((alias) => normalizar(header) === normalizar(alias)));
    if (match) mapping[field.id] = match;
  }
  return mapping;
}

function valor(row: Fila, column?: string) {
  const raw = column ? row[column] : undefined;
  return raw == null ? '' : String(raw).trim();
}

export default function GanadoImportModal({ onClose, animales, lotes }: { onClose: () => void; animales: Animal[]; lotes: LoteGanadero[] }) {
  const queryClient = useQueryClient();
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Fila[]>([]);
  const [mapping, setMapping] = useState<Partial<Record<CampoImportacion, string>>>({});
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loteGeneral, setLoteGeneral] = useState('');
  const [lotePorFila, setLotePorFila] = useState<Record<number, string>>({});
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState<number | null>(null);
  const [excluidas, setExcluidas] = useState<Record<number, boolean>>({});

  const listos = useMemo(() => rows.map((row) => ({
    nombre: valor(row, mapping.nombre),
    caravana: valor(row, mapping.caravana),
    especie: valor(row, mapping.especie),
    sexo: valor(row, mapping.sexo),
    categoria: valor(row, mapping.categoria),
    peso: valor(row, mapping.peso),
    fechaNacimiento: valor(row, mapping.fechaNacimiento),
    observaciones: valor(row, mapping.observaciones),
    lote: valor(row, mapping.lote),
  })), [rows, mapping]);
  const caravanasExistentes = useMemo(() => new Set(animales.map((animal) => animal.caravana?.trim().toLocaleLowerCase()).filter(Boolean)), [animales]);
  const repetidasEnArchivo = useMemo(() => {
    const contadores = new Map<string, number>();
    listos.forEach((row) => { const key = row.caravana.trim().toLocaleLowerCase(); if (key) contadores.set(key, (contadores.get(key) ?? 0) + 1); });
    return contadores;
  }, [listos]);
  const gruposDeLote = useMemo(() => [...new Set(listos.map((row) => row.lote.trim()).filter(Boolean))], [listos]);
  const filasIncluidas = listos.map((row, index) => ({ row, index })).filter(({ index }) => !excluidas[index]);

  function resolverGrupoLote(nombre: string, loteId: string) {
    const valorBuscado = normalizar(nombre);
    const filasActualizadas: Record<number, string> = { ...lotePorFila };
    listos.forEach((row, index) => {
      if (normalizar(row.lote) === valorBuscado) filasActualizadas[index] = loteId;
    });
    setLotePorFila(filasActualizadas);
  }

  function problemas(row: (typeof listos)[number], index: number) {
    const result: string[] = [];
    if (!row.nombre) result.push('Falta nombre/identificación');
    if (!['BOVINO', 'PORCINO', 'EQUINO', 'OVINO', 'CAPRINO', 'AVIAR'].includes(enumValor(row.especie, ESPECIE_ALIASES))) result.push('Especie inválida');
    if (!['MACHO', 'HEMBRA'].includes(enumValor(row.sexo, SEXO_ALIASES))) result.push('Sexo inválido');
    const categorias = ['VACA','VAQUILLONA','TERNERA','TORO','NOVILLO','TERNERO','CERDA','VERRACO','LECHON','YEGUA','POTRANCA','PADRILLO','POTRO','OVEJA','BORREGA','CARNERO','CORDERO','CABRA','CABRIO','CABRITO','GALLINA','GALLO','POLLO','POLLA'];
    if (!categorias.includes(row.categoria.toUpperCase())) result.push('Categoría inválida');
    if (row.fechaNacimiento && Number.isNaN(Date.parse(row.fechaNacimiento))) result.push('Fecha inválida');
    const key = row.caravana.trim().toLocaleLowerCase();
    if (key && caravanasExistentes.has(key)) result.push('Caravana ya registrada');
    if (key && (repetidasEnArchivo.get(key) ?? 0) > 1) result.push('Caravana repetida en la planilla');
    if (row.peso && (!Number.isFinite(Number(row.peso.replace(',', '.'))) || Number(row.peso.replace(',', '.')) < 0)) result.push('Peso inválido');
    const loteId = lotePorFila[index] ?? loteGeneral;
    if (loteId && !lotes.some((lote) => String(lote.id) === loteId && lote.estado === 'ACTIVO')) result.push('Lote no disponible');
    return result;
  }

  async function confirmar() {
    const invalidas = filasIncluidas.flatMap(({ row, index }) => problemas(row, index).length ? [index + 1] : []);
    if (invalidas.length) { toast.error('Corregí o quitá las filas con observaciones antes de importar.'); return; }
    if (!filasIncluidas.length) { toast.error('Seleccioná al menos una fila para importar.'); return; }
    setGuardando(true);
    try {
      const payload = filasIncluidas.map(({ row, index }) => ({
        nombre: row.nombre,
        caravana: row.caravana || undefined,
        especie: enumValor(row.especie, ESPECIE_ALIASES) as import('../../api/types').Especie,
        sexo: enumValor(row.sexo, SEXO_ALIASES) as import('../../api/types').Sexo,
        categoria: row.categoria.toUpperCase() as import('../../api/types').CategoriaAnimal,
        peso: row.peso ? Number(row.peso.replace(',', '.')) : undefined,
        fechaNacimiento: row.fechaNacimiento ? new Date(row.fechaNacimiento).toISOString() : undefined,
        observaciones: row.observaciones || undefined,
        loteGanaderoId: Number(lotePorFila[index] ?? loteGeneral) || undefined,
      }));
      const result = await ganadoApi.importar(payload);
      toast.success(`Se importaron ${result.importados} animales.`);
      setResultado(result.importados);
      await queryClient.invalidateQueries({ queryKey: ['ganado'] });
      await queryClient.invalidateQueries({ queryKey: ['ganado-lotes'] });
    } catch (cause) {
      toast.error((cause as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'No se pudo completar la importación.');
    } finally { setGuardando(false); }
  }

  async function cargar(file?: File) {
    if (!file) return; setRows([]);
    setError('');
    setLoading(true);
    try {
      if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Elegí un archivo .xlsx o .csv.');
      if (file.size > 10 * 1024 * 1024) throw new Error('El archivo no puede superar 10 MB.');
      const workbook = XLSX.read(await file.arrayBuffer(), { cellDates: true, raw: true });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!sheet) throw new Error('No encontramos una hoja con datos.');
      const data = parseImportSheet<Fila>(sheet);
      if (!data.length) throw new Error('La planilla no contiene filas para leer.');
      const columns = Object.keys(data[0]);
      setFileName(file.name);
      setHeaders(columns);
      setRows(data);
      const detectedMapping = detectar(columns);
      setMapping(detectedMapping);
      if (detectedMapping.lote) {
        setLotePorFila(Object.fromEntries(data.map((row, index) => {
          const target = normalizar(valor(row, detectedMapping.lote));
          const matched = lotes.find((lote) => normalizar(lote.nombre) === target && lote.estado === 'ACTIVO');
          return [index, matched ? String(matched.id) : ''];
        }).filter((entry) => entry[1] !== '')));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos leer el archivo.');
      setHeaders([]); setRows([]); setMapping({});
    } finally {
      setLoading(false);
    }
  }

  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Importar animales">
    <section className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <header className="flex items-start justify-between border-b border-slate-200 p-5 dark:border-slate-700">
        <div><h2 className="text-xl font-bold text-slate-900 dark:text-white">Importar animales</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Subí una planilla: vamos a completar automáticamente los datos y podés ajustar las columnas.</p></div>
        <button onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={18} /></button>
      </header>
      <div className="overflow-y-auto p-5">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50 p-6 text-center hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50">
          <Upload className="text-emerald-700 dark:text-emerald-300" />
          <span className="font-semibold text-slate-900 dark:text-white">{loading ? 'Leyendo planilla…' : fileName || 'Elegir archivo Excel o CSV'}</span>
          <span className="text-xs text-slate-600 dark:text-slate-300">Se procesa en este navegador · máximo 10 MB y 5.000 filas</span>
          <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(event) => void cargar(event.target.files?.[0])} />
        </label>
        {error && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
        {resultado !== null ? <div className="my-8 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center dark:border-emerald-800 dark:bg-emerald-950/40"><div className="text-3xl font-bold text-emerald-800 dark:text-emerald-200">{resultado}</div><h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">Animales importados</h3><p className="mt-1 text-sm text-slate-700 dark:text-slate-300">La importación se guardó correctamente en esta organización.</p></div> : headers.length > 0 && <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CAMPOS.map((field) => <label key={field.id} className="text-sm font-medium text-slate-700 dark:text-slate-200">{field.label}
              <select value={mapping[field.id] ?? ''} onChange={(event) => setMapping((current) => ({ ...current, [field.id]: event.target.value || undefined }))} className="input mt-1 w-full">
                <option value="">No importar</option>{headers.map((header) => <option key={header} value={header}>{header}</option>)}
              </select>
            </label>)}
          </div>
          <div className="mt-5 max-w-sm"><label className="text-sm font-semibold text-slate-800 dark:text-slate-100">Asignar un lote a toda la importación (opcional)
            <select value={loteGeneral} onChange={(event) => setLoteGeneral(event.target.value)} className="input mt-1 w-full"><option value="">Dejar sin lote</option>{lotes.filter((lote) => lote.estado === 'ACTIVO').map((lote) => <option key={lote.id} value={lote.id}>{lote.nombre}</option>)}</select>
          </label><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">También podés elegir un lote distinto en cada fila.</p></div>
          {gruposDeLote.length > 0 && <section className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30"><h3 className="font-semibold text-amber-950 dark:text-amber-100">Resolver rodeos o lotes de la planilla</h3><p className="mt-1 text-sm text-amber-900 dark:text-amber-200">Los nombres se agruparon para facilitar la asignación. Si uno no existe, podés dejarlo sin asignar y crearlo desde Ganadería antes de volver a importar.</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{gruposDeLote.map((nombre) => { const exacto = lotes.find((lote) => normalizar(lote.nombre) === normalizar(nombre) && lote.estado === 'ACTIVO'); const indexPrimero = listos.findIndex((row) => normalizar(row.lote) === normalizar(nombre)); const current = lotePorFila[indexPrimero] ?? (exacto ? String(exacto.id) : ''); return <label key={nombre} className="text-sm font-medium text-slate-800 dark:text-slate-100">{nombre}{!exacto && <span className="ml-2 text-xs font-normal text-amber-800 dark:text-amber-200">No coincide con un lote existente</span>}<select value={current} onChange={(event) => resolverGrupoLote(nombre, event.target.value)} className="input mt-1 w-full"><option value="">Dejar sin asignar</option>{lotes.filter((lote) => lote.estado === 'ACTIVO').map((lote) => <option key={lote.id} value={lote.id}>{lote.nombre}</option>)}</select></label>; })}</div></section>}
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300"><FileSpreadsheet className="mr-1 inline" size={16} />{rows.length} filas · {filasIncluidas.length} incluidas · vista de hasta 100 registros:</p>
          <div className="mt-2 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="min-w-full text-left text-xs"><thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"><tr><th className="px-3 py-2">Incluir</th><th className="px-3 py-2">Fila</th>{CAMPOS.map((field) => mapping[field.id] && <th key={field.id} className="whitespace-nowrap px-3 py-2">{field.label}</th>)}<th className="px-3 py-2">Lote</th><th className="px-3 py-2">Revisión</th></tr></thead>
              <tbody>{listos.slice(0, 100).map((row, index) => { const issues = problemas(row, index); return <tr key={index} className={`border-t border-slate-200 align-top dark:border-slate-700 ${excluidas[index] ? 'opacity-50' : ''}`}><td className="px-3 py-2"><input type="checkbox" aria-label={`Incluir fila ${index + 1}`} checked={!excluidas[index]} onChange={(event) => setExcluidas((current) => ({ ...current, [index]: !event.target.checked }))} /></td><td className="px-3 py-2 text-slate-500">{index + 1}</td>{CAMPOS.map((field) => mapping[field.id] && <td key={field.id} className="max-w-48 truncate px-3 py-2 text-slate-700 dark:text-slate-200">{String(row[field.id]) || '—'}</td>)}<td className="min-w-40 px-2 py-1"><select aria-label={`Lote de fila ${index + 1}`} value={lotePorFila[index] ?? loteGeneral} onChange={(event) => setLotePorFila((current) => ({ ...current, [index]: event.target.value }))} className="input w-full"><option value="">Sin lote</option>{lotes.filter((lote) => lote.estado === 'ACTIVO').map((lote) => <option key={lote.id} value={lote.id}>{lote.nombre}</option>)}</select></td><td className="min-w-48 px-3 py-2">{issues.length ? <span className="text-amber-700 dark:text-amber-300">{issues.join(' · ')}</span> : <span className="font-semibold text-emerald-700 dark:text-emerald-300">Lista para importar</span>}</td></tr>; })}</tbody>
            </table>
          </div>
          <p className="mt-3 rounded-lg bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950/40 dark:text-sky-100">El servidor vuelve a verificar permisos, límites y caravanas antes de guardar. La operación se confirma completa o no se guarda.</p>
        </>}
      </div>
      <footer className="flex justify-end gap-2 border-t border-slate-200 p-4 dark:border-slate-700"><button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">{resultado !== null ? 'Listo' : 'Cerrar'}</button>{resultado === null && rows.length > 0 && <button disabled={guardando || !filasIncluidas.length || filasIncluidas.some(({ row, index }) => problemas(row, index).length > 0)} onClick={() => void confirmar()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{guardando ? 'Importando…' : `Importar ${filasIncluidas.length} animales`}</button>}</footer>
    </section>
  </div>;
}
