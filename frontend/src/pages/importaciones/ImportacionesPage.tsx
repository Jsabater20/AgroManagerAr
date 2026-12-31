import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { organizacionesApi } from '../../api/organizaciones.api';
import { useAuthStore } from '../../store/auth.store';
import { importGuides, templateRows, visibleImports } from '../../config/imports';
import ImportPreparationPanel from '../../components/ui/ImportPreparationPanel';
import ImportHistoryPanel from '../../components/ui/ImportHistoryPanel';
import ImportWorkspace from '../../components/ui/ImportWorkspace';

export default function ImportacionesPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const user = useAuthStore(state => state.usuario);
  const owner = user?.organizaciones?.some(org => org.id === Number(orgId) && org.propietarioId === user.id) ?? false;
  const member = useQuery({ queryKey: ['miembro-actual',Number(orgId)], queryFn: () => organizacionesApi.obtenerMiembroActual(Number(orgId)), enabled: !!user && !owner && Number(orgId)>0, retry: false });
  const modules = member.data?.modulos.filter(item=>item.activo).map(item=>item.moduloNombre) ?? [];
  const choices = visibleImports(owner,modules);
  const [selected,setSelected] = useState('');
  const [ready,setReady] = useState(false);
  const [downloadError,setDownloadError] = useState('');
  const guide = choices.find(item=>item.id===selected);
  function download(format: 'xlsx'|'csv') {
    if (!guide) return;
    setDownloadError('');
    try {
      const book = XLSX.utils.book_new();
      const sheet = XLSX.utils.json_to_sheet(templateRows(guide));
      sheet['!cols'] = Object.keys(templateRows(guide)[0]).map(()=>({ wch: 25 }));
      XLSX.utils.book_append_sheet(book,sheet,'Datos');
      if (format==='xlsx') XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
        ['GUÍA — '+guide.title],['La fila de ejemplo es ficticia: reemplazala antes de importar.'],
        [guide.note],['Columnas opcionales: '+guide.optional.join(', ')],
        ['Fechas: DD/MM/AAAA o AAAA-MM-DD. Elegí el formato de números de tu archivo en el asistente.'],
        ['Podés usar tus propios encabezados y relacionar las columnas en la vista previa.'],
        ['Elegí la hoja con tus registros y la fila de encabezados. No selecciones la hoja Ayuda.'],
        ['El destino se elige en el asistente cuando corresponde.'],
      ]),'Ayuda');
      XLSX.writeFile(book,'agromanager-'+guide.id+'.'+format,{ bookType:format });
    } catch { setDownloadError('No se pudo descargar. Probá el otro formato.'); }
  }
  if (!owner && member.isPending) return <p role="status">Cargando tus accesos…</p>;
  if (!owner && member.isError) return <p role="alert" className="text-red-700 dark:text-red-300">No pudimos verificar tus permisos. Reintentá antes de importar.</p>;
  return <div className="space-y-6 text-slate-900 dark:text-slate-100">
    <header><h1 className="text-2xl font-bold">Traé tus planillas a AgroManager</h1><p className="mt-2 text-slate-600 dark:text-slate-300">Elegí qué información tenés. Podés usar tu propio Excel o CSV: las plantillas son opcionales. Te indicamos qué preparar y dónde cargarlo. Disponible en Free, Pro y Empresa según tus permisos y límites actuales.</p></header>
    <ImportWorkspace key={user?.id+':'+orgId} choices={choices} owner={owner}/>
    <ImportPreparationPanel/>
    <ol className="grid gap-3 sm:grid-cols-3" aria-label="Pasos de importación">{['1. Elegí los datos','2. Prepará la planilla','3. Revisá y confirmá'].map(text=><li key={text} className="rounded-xl border border-slate-300 bg-white p-4 font-semibold dark:border-slate-600 dark:bg-slate-900">{text}</li>)}</ol>
    <section className="rounded-2xl border border-slate-300 bg-white p-5 dark:border-slate-600 dark:bg-slate-900">
      <label htmlFor="import-kind" className="font-semibold">¿Qué querés cargar?</label>
      <select id="import-kind" className="input mt-2 w-full" value={guide?.id??''} onChange={event=>{setSelected(event.target.value);setReady(false);setDownloadError('');}}>
        <option value="">Elegí una sección</option>{choices.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
      {!choices.length && <p className="mt-3">No tenés módulos habilitados para importar. Pedile acceso al owner.</p>}
    </section>
    {guide && <section key={guide.id} className="space-y-4 rounded-2xl border border-slate-300 bg-white p-5 dark:border-slate-600 dark:bg-slate-900">
      <h2 className="text-xl font-bold">Preparar: {guide.title}</h2><p>{guide.note}</p>
      <h3 className="font-semibold">Antes de cargar</h3>
      {guide.prerequisites.length ? <ul className="list-inside list-disc space-y-2">{guide.prerequisites.map(item=><li key={item.section}>{owner||modules.includes(item.module)?<Link className="font-semibold text-emerald-800 underline dark:text-emerald-300" to={'/org/'+orgId+'/'+item.section}>{item.label}: revisar o crear primero</Link>:<span>{item.label}: pedile al owner que lo prepare o te habilite acceso.</span>}</li>)}</ul>:<p>No necesitás importar otro módulo primero. Revisá que estos datos no estén cargados.</p>}
      <div className="rounded-xl border border-sky-300 bg-sky-50 p-4 text-sky-950 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-100">
        <h3 className="font-semibold">Plantilla de ejemplo (opcional)</h3><p className="my-2 text-sm">Si usás la plantilla, reemplazá la fila ficticia por tus datos. También podés cargar tu propia planilla sin cambiar sus encabezados. Nada se guarda hasta confirmar en el importador. Excel incluye una hoja de ayuda; CSV lleva solo los datos.</p>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={()=>download('xlsx')} className="rounded-lg bg-sky-800 px-4 py-2 text-white">Descargar Excel</button><button type="button" onClick={()=>download('csv')} className="rounded-lg border border-sky-700 px-4 py-2 font-semibold">Descargar CSV</button></div>
        {downloadError&&<p role="alert">{downloadError}</p>}
      </div>
      <p className="text-sm">Elegí la hoja, la fila de encabezados y el formato numérico de tu archivo (por ejemplo, Argentina: 1.250,50). Se admiten fechas DD/MM/AAAA o AAAA-MM-DD. Podés reunir varios archivos y hojas en el centro de arriba, y revisar cada hoja antes de confirmar. Hasta 500 registros por hoja; galpones avícolas admite hasta 100 por confirmación. Los límites de tu plan también se aplican.</p>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={ready} onChange={event=>setReady(event.target.checked)}/><span>Tengo mi planilla y revisé los registros necesarios. Si usé una plantilla, reemplacé sus datos de ejemplo.</span></label>
      {ready&&guide.centerOnly?<a href="#workspace-title" className="inline-block rounded-lg bg-emerald-800 px-4 py-3 font-semibold text-white">Abrir el centro de importación de arriba</a>:ready ? <Link className="inline-block rounded-lg bg-emerald-800 px-4 py-3 font-semibold text-white" to={'/org/'+orgId+'/'+guide.section}>Ir a {guide.title}</Link>:<button disabled className="rounded-lg bg-slate-200 px-4 py-3 text-slate-600 dark:bg-slate-800 dark:text-slate-400">Prepará los datos para continuar</button>}
      <p className="text-sm">{guide.centerOnly?'En el centro de arriba, agregá el archivo, elegí su hoja y seleccioná este tipo de información. En otros módulos usá':'En la pantalla de destino elegí'} <strong>{guide.action}</strong>. Después: subir archivo → revisar columnas → corregir filas → confirmar → leer el resumen. Navegar o descargar no guarda ningún dato.</p>
    </section>}
    <aside className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"><strong>Para una primera carga:</strong> campos/lotes y catálogos → animales/equipos/siembras/galpones/cultivos/cuadros → registros diarios, cosechas y aplicaciones. Los reportes se generan con esos registros, no se importan como si fueran movimientos. Dividí archivos grandes y revisá duplicados antes de confirmar.</aside>
    <p className="text-xs text-slate-600 dark:text-slate-300">{importGuides.length} tipos de carga disponibles. Se muestran solo los habilitados para tu cuenta.</p>
    <ImportHistoryPanel/>
  </div>;
}
