import { BookOpen, ChevronDown, Compass, MousePointer2, CircleCheck } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { getSectionGuide } from '../../config/sectionGuides';

const stepIcons = [Compass, MousePointer2, CircleCheck];

export default function SectionGuide() {
  const { pathname } = useLocation();
  const guide = getSectionGuide(pathname);
  if (!guide) return null;

  return (
    <details key={pathname} className="section-guide group mb-6 rounded-2xl border border-emerald-200 bg-white dark:border-emerald-900 dark:bg-gray-900">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 sm:px-5">
        <span className="flex min-w-0 items-center gap-3">
          <BookOpen size={19} className="shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <span><span className="block text-sm font-semibold text-gray-900">¿Cómo uso {guide.title === 'Inicio' ? 'AgroManager' : 'esta sección'}?</span><span className="mt-0.5 hidden text-xs text-gray-500 sm:block">{guide.purpose}</span></span>
        </span>
        <span className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"><span className="group-open:hidden">Ver 3 pasos</span><span className="hidden group-open:inline">Cerrar guía</span><ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden="true" /></span>
      </summary>
      <div className="border-t border-emerald-100 p-4 dark:border-emerald-900 sm:p-5">
        <p className="mb-4 text-sm text-gray-600 sm:hidden">{guide.purpose}</p>
        <ol className="grid gap-3 md:grid-cols-3" aria-label={`Pasos para usar ${guide.title}`}>
          {guide.steps.map(([title, description], index) => {
            const Icon = stepIcons[index];
            return <li key={title} className="rounded-xl bg-gray-50 p-4 dark:bg-gray-800">
              <div className="mb-3 flex items-center justify-between"><span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white" aria-label={`Paso ${index + 1}`}>{index + 1}</span><Icon size={24} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" /></div>
              <h2 className="text-sm font-bold text-gray-900">{title}</h2><p className="mt-2 text-sm leading-relaxed text-gray-600">{description}</p>
            </li>;
          })}
        </ol>
        <p className="mt-4 border-l-2 border-emerald-500 pl-3 text-sm leading-relaxed text-gray-600"><strong className="text-gray-900">Para tener en cuenta: </strong>{guide.tip}</p>
      </div>
    </details>
  );
}
