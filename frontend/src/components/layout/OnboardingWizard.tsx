import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createOnboardingCampo } from '../../api/onboarding.api';
import type { OnboardingRequest, OnboardingResult } from '../../api/onboarding.api';
import type { ActividadProductiva } from '../../api/organizaciones.api';
import { camposApi } from '../../api/campos.api';
import { getErrorMessage } from '../../lib/errorMessage';
import { onboardingActivities, prepareOnboardingCampo } from '../../lib/onboarding';

export default function OnboardingWizard({onClose}:{onClose:()=>void}) {
  const {orgId}=useParams<{orgId:string}>();
  const navigate=useNavigate();
  const client=useQueryClient();
  const [step,setStep]=useState<'welcome'|'field'|'review'|'done'>('welcome');
  const [values,setValues]=useState({nombre:'',hectareas:'',loteNombre:'',loteHa:'',actividades:[] as ActividadProductiva[]});
  const [created,setCreated]=useState<OnboardingResult|null>(null);
  const [error,setError]=useState('');
  const [uncertain,setUncertain]=useState(false);
  const pending=useRef<OnboardingRequest|null>(null);
  const fields=useQuery({queryKey:['campos',orgId],queryFn:()=>camposApi.getAll(),enabled:Number(orgId)>0,retry:false});
  const mutation=useMutation({
    mutationFn:createOnboardingCampo,
    retry:false,
    onSuccess:result=>{
      setCreated(result);setUncertain(false);setError('');pending.current=null;setStep('done');
      void client.invalidateQueries({queryKey:['campos']});
      void client.invalidateQueries({queryKey:['importaciones-historial']});
    },
    onError:cause=>{
      const status=(cause as {response?:{status?:number}})?.response?.status;
      const unknown=!status||status>=500;
      setUncertain(unknown);
      if(!unknown)pending.current=null;
      setError(getErrorMessage(cause,'No pudimos confirmar la respuesta del servidor.'));
    },
  });
  function leave(section?:string){
    if(mutation.isPending)return;
    if(uncertain&&!window.confirm('La respuesta quedó sin confirmar. El campo podría haberse guardado. Antes de volver a crearlo, revisá Campos o reintentá esta misma confirmación. ¿Salir igualmente?'))return;
    onClose();
    if(section)navigate('/org/'+orgId+'/'+section);
  }
  function review(){
    try{prepareOnboardingCampo(values);setError('');setStep('review');}catch(cause){setError(cause instanceof Error?cause.message:'Revisá los datos.');}
  }
  function confirm(){
    if(mutation.isPending)return;
    try{
      if(!pending.current)pending.current={...prepareOnboardingCampo(values),idempotencyKey:crypto.randomUUID()};
      mutation.mutate(pending.current);
    }catch(cause){setError(cause instanceof Error?cause.message:'Revisá los datos.');}
  }
  function activity(id:ActividadProductiva){
    setValues(current=>({...current,actividades:current.actividades.includes(id)?current.actividades.filter(item=>item!==id):[...current.actividades,id]}));
  }
  const button='min-h-11 rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50';
  const secondary='min-h-11 rounded-xl border border-slate-400 px-4 py-3 font-semibold hover:bg-slate-100 dark:border-slate-500 dark:hover:bg-slate-800 disabled:opacity-50';
  return <div role="dialog" aria-modal="true" aria-labelledby="onboarding-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
    <section className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-300 bg-white p-5 text-slate-900 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 sm:p-6">
      <header className="mb-5 flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">Primeros pasos</p><h2 id="onboarding-title" className="mt-1 text-xl font-bold">{step==='welcome'?'¿Cómo querés empezar?':step==='field'?'Solo lo indispensable':step==='review'?'Revisá antes de guardar':'Tu campo ya está guardado'}</h2></div><button type="button" aria-label="Cerrar primeros pasos" disabled={mutation.isPending} onClick={()=>leave()} className={secondary}>Cerrar</button></header>
      {step==='welcome'&&<div className="space-y-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">No necesitás completar todo hoy. Elegí el camino que te sirva; podés volver desde “Primeros pasos”.</p>
        {fields.isPending?<p role="status">Verificando si ya tenés campos…</p>:fields.isError?<p role="alert">No pudimos consultar tus campos. <button type="button" className="underline" onClick={()=>void fields.refetch()}>Reintentar</button></p>:Boolean(fields.data?.length)&&<p className="rounded-xl border border-sky-400 bg-sky-50 p-3 text-sm text-sky-950 dark:bg-sky-950 dark:text-sky-100">Ya tenés {fields.data?.length} campos. <Link onClick={()=>leave()} className="font-semibold underline" to={'/org/'+orgId+'/campos'}>Revisalos antes de crear otro.</Link></p>}
        <button type="button" disabled={!fields.isSuccess} onClick={()=>setStep('field')} className={'block w-full text-left '+secondary}><strong className="block">Comenzar desde cero</strong><span className="mt-1 block text-sm font-normal">Guardá un campo con nombre y superficie. El resto puede esperar.</span></button>
        <button type="button" onClick={()=>leave('importaciones')} className={'block w-full text-left '+button}><strong className="block">Ya tengo datos en Excel o CSV</strong><span className="mt-1 block text-sm font-normal">Importá varias planillas, revisá los destinos y confirmá cada carga.</span></button>
        <button type="button" onClick={()=>leave('dashboard')} className={'block w-full text-left '+secondary}><strong className="block">Explorar sin cargar datos</strong><span className="mt-1 block text-sm font-normal">Conocé las secciones. No se crean registros de ejemplo en tu cuenta.</span></button>
      </div>}
      {step==='field'&&<form onSubmit={event=>{event.preventDefault();review();}} className="space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-300">Creá un campo, no toda la empresa. Si ya lo tenés en una planilla, volvé y elegí importar.</p>
        <label className="block text-sm font-semibold">Nombre del campo *<input autoFocus required value={values.nombre} onChange={event=>setValues({...values,nombre:event.target.value})} className="input mt-1 w-full" placeholder="Ej.: La Esperanza"/></label>
        <label className="block text-sm font-semibold">Superficie total en hectáreas *<input type="number" min="0.1" step="any" required value={values.hectareas} onChange={event=>setValues({...values,hectareas:event.target.value})} className="input mt-1 w-full" placeholder="Ej.: 150"/></label>
        <details className="rounded-xl border border-slate-300 p-3 dark:border-slate-600"><summary className="cursor-pointer font-semibold">Agregar un primer lote (opcional)</summary><p className="my-2 text-sm">Un lote es una parte del campo. Puede ocupar menos que el total; podés agregar los demás después.</p><label className="block text-sm">Nombre del lote<input value={values.loteNombre} onChange={event=>setValues({...values,loteNombre:event.target.value})} className="input mt-1 w-full" placeholder="Ej.: Norte"/></label><label className="mt-3 block text-sm">Superficie del lote en hectáreas<input type="number" min="0.1" step="any" value={values.loteHa} onChange={event=>setValues({...values,loteHa:event.target.value})} className="input mt-1 w-full"/></label></details>
        <details className="rounded-xl border border-slate-300 p-3 dark:border-slate-600"><summary className="cursor-pointer font-semibold">Actividades del campo (opcional)</summary><p className="my-2 text-sm">Podés elegir varias. Se guardan en este campo, sin cambiar permisos ni contratar módulos.</p><div className="grid gap-3 sm:grid-cols-2">{onboardingActivities.map(item=><label key={item.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={values.actividades.includes(item.id)} onChange={()=>activity(item.id)}/>{item.label}</label>)}</div></details>
        <p className="text-sm text-slate-600 dark:text-slate-300">Ubicación, mapas y otros detalles se completan después en Campos. No hace falta crear un catálogo de cultivos para empezar.</p>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={()=>{setStep('welcome');setError('');}} className={secondary}>Volver</button><button type="submit" className={button}>Revisar datos</button></div>
      </form>}
      {step==='review'&&<div className="space-y-4">
        <dl className="space-y-2 rounded-xl border border-slate-300 p-4 dark:border-slate-600"><div><dt className="text-sm text-slate-600 dark:text-slate-300">Campo</dt><dd className="font-bold">{values.nombre.trim()} · {values.hectareas} ha</dd></div><div><dt className="text-sm text-slate-600 dark:text-slate-300">Primer lote</dt><dd>{values.loteNombre.trim()?values.loteNombre.trim()+' · '+values.loteHa+' ha':'Sin lote: lo podés agregar después.'}</dd></div><div><dt className="text-sm text-slate-600 dark:text-slate-300">Actividades</dt><dd>{onboardingActivities.filter(item=>values.actividades.includes(item.id)).map(item=>item.label).join(', ')||'Sin definir por ahora.'}</dd></div></dl>
        <p className="text-sm">Se guardan juntos el campo y el lote, si lo agregaste. Se respetan los límites de tu plan. No se crean animales, siembras ni gastos.</p>
        {uncertain&&<p role="alert" className="rounded-xl border border-amber-500 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">La respuesta quedó sin confirmar. No cambies los datos ni crees otro campo: reintentá la misma confirmación para recuperar el resultado sin duplicarlo.</p>}
        <div className="flex flex-wrap gap-2"><button type="button" disabled={mutation.isPending||uncertain} onClick={()=>{setStep('field');setError('');pending.current=null;}} className={secondary}>Corregir</button><button type="button" disabled={mutation.isPending} onClick={confirm} className={button}>{mutation.isPending?'Confirmando…':uncertain?'Reintentar la misma confirmación':'Confirmar y guardar'}</button></div>
      </div>}
      {step==='done'&&created&&<div className="space-y-4">
        <p className="rounded-xl border border-emerald-500 bg-emerald-50 p-4 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100"><strong>{created.nombre}</strong> quedó guardado{created.conLote?' con su primer lote':''}.</p>
        <p className="text-sm">Elegí qué querés hacer ahora. Cada sección te indica qué información necesitás; no tenés que completar todo de una vez.</p>
        <div className="grid gap-2 sm:grid-cols-2"><button type="button" className={button} onClick={()=>leave('campos/'+created.id)}>Ver mi campo</button><button type="button" className={secondary} onClick={()=>leave('importaciones')}>Importar mis planillas</button>{onboardingActivities.filter(item=>values.actividades.includes(item.id)).map(item=><button key={item.id} type="button" className={secondary} onClick={()=>leave(item.section)}>Ir a {item.label}</button>)}</div>
        <button type="button" className={secondary} onClick={()=>leave('dashboard')}>Continuar al inicio</button>
      </div>}
      {error&&<p role="alert" className="mt-4 rounded-xl border border-red-400 bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-100">{error}</p>}
    </section>
  </div>;
}
