import { ArrowRight, Check, ClipboardList, MapPin, DollarSign } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function GettingStarted({ orgId, hasCampos, hasMovimientos, hasTareas }: {
  orgId: string;
  hasCampos: boolean;
  hasMovimientos: boolean;
  hasTareas: boolean;
}) {
  const steps = [
    { title: 'Ubicá tu campo', description: 'Creá el establecimiento y sus lotes.', to: 'campos', icon: MapPin, done: hasCampos },
    { title: 'Anotá una tarea', description: 'Definí qué hay que hacer y para cuándo.', to: 'tareas', icon: ClipboardList, done: hasTareas },
    { title: 'Anotá un ingreso o gasto', description: 'Llevá tus números desde el primer día.', to: 'finanzas', icon: DollarSign, done: hasMovimientos },
  ];
  const completed = steps.filter((step) => step.done).length;
  const firstPending = steps.findIndex((step) => !step.done);
  if (completed === steps.length) return null;

  return (
    <section className="rounded-2xl border border-emerald-200 bg-white p-5 dark:border-emerald-900 dark:bg-gray-900" aria-labelledby="getting-started-title">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Empezá por acá</p><h2 id="getting-started-title" className="mt-1 text-lg font-bold text-gray-900 dark:text-gray-100">Algunas ideas para seguir, a tu ritmo.</h2><p className="mt-1 text-sm text-gray-600 dark:text-gray-300">Son sugerencias, no requisitos para usar la cuenta. Si ya tenés planillas, evitá volver a cargar todo a mano.</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{completed} de 3 completos</span></div>
      <Link to={'/org/'+orgId+'/importaciones'} className="mb-4 inline-flex min-h-11 items-center rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white">Ya tengo datos: importar Excel o CSV</Link><ol className="grid gap-3 sm:grid-cols-3">{steps.map(({ title, description, to, icon: Icon, done }, index) => <li key={to}><Link to={`/org/${orgId}/${to}`} className={`flex h-full flex-col rounded-xl border p-4 transition hover:border-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${index === firstPending ? 'border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30' : 'border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800'}`}><div className="mb-3 flex items-center justify-between"><Icon size={21} className="text-emerald-700 dark:text-emerald-400" aria-hidden="true" /><span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">{done ? <Check size={14} aria-label="Completo" /> : index + 1}</span></div><h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{title}</h3><p className="mt-1 flex-1 text-xs leading-relaxed text-gray-600 dark:text-gray-300">{description}</p><span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">{done ? 'Ver registros' : 'Continuar'}<ArrowRight size={13} aria-hidden="true" /></span></Link></li>)}</ol>
    </section>
  );
}
