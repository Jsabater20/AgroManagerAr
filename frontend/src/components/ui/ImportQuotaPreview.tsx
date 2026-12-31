import type { WorkspaceImportMode } from '../../lib/importWorkspace';
import { useImportQuota } from '../../hooks/useImportQuota';
import { getErrorMessage } from '../../lib/errorMessage';
export default function ImportQuotaPreview({ mode, rows,compact=false }: { mode: WorkspaceImportMode; rows: Record<string, unknown>[];compact?:boolean }) {
  const result = useImportQuota(mode,rows);
  if (!rows.length) return null;
  if(compact&&result.isSuccess&&result.data.permitido)return <p className="my-3 text-sm text-emerald-800 dark:text-emerald-300" role="status">La selección respeta los límites de tu plan.</p>;
  return <aside className="my-3 rounded-xl border border-sky-400 bg-sky-50 p-3 text-sm text-sky-950 dark:bg-sky-950 dark:text-sky-100" aria-live="polite">
    {result.isPending ? 'Verificando cupos actuales…' : result.isError ? <><span>{getErrorMessage(result.error,'No pudimos verificar los cupos. Revisá tu conexión y tus accesos antes de confirmar.')}</span><button className="ml-2 underline" type="button" onClick={() => void result.refetch()}>Reintentar</button></> : <><strong>{result.data.permitido ? 'La selección entra en el cupo actual.' : 'La selección supera el cupo disponible: excluí filas antes de confirmar.'}</strong>{result.data.cupos.map((item, index) => <p key={index}>{item.destinoId ? `Destino #${item.destinoId}: ` : ''}{item.solicitados} por importar · {item.disponibles === null ? 'sin límite comercial para esta carga' : `${item.disponibles} disponibles de ${item.limite}`}</p>)}<p>{result.data.aviso}</p></>}
  </aside>;
}
