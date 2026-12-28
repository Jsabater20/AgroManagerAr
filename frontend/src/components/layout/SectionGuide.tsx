import { BookOpen, ChevronDown, PlayCircle, HelpCircle } from 'lucide-react';
import { lazy, Suspense, useId, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  getSectionGuide,
  type SectionGuide as Guide,
} from '../../config/sectionGuides';

const GuideExample = lazy(() => import('./GuideExample'));

function GuideContent({ guide }: { guide: Guide }) {
  const [selected, setSelected] = useState(0);
  const [showExample, setShowExample] = useState(false);
  const id = useId();
  const current = guide.tasks[selected];
  return (
    <div className="space-y-5 border-t border-emerald-100 p-4 dark:border-emerald-900 sm:p-5">
      <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
        {guide.purpose}
      </p>
      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            ¿Qué querés hacer?
          </p>
          <div
            className="flex flex-col gap-2"
            role="group"
            aria-label={`Temas de ayuda de ${guide.title}`}
          >
            {guide.tasks.map((item, index) => (
              <button
                key={item.title}
                type="button"
                aria-pressed={selected === index}
                aria-controls={`${id}-instructions`}
                onClick={() => {
                  setSelected(index);
                  setShowExample(false);
                }}
                className={`min-h-11 rounded-xl border px-3 py-3 text-left text-sm font-semibold transition-colors ${selected === index ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100' : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800'}`}
              >
                {item.title}
              </button>
            ))}
          </div>
        </div>
        <section
          id={`${id}-instructions`}
          className="min-w-0 rounded-xl bg-gray-50 p-4 dark:bg-gray-800/50"
          aria-labelledby={`${id}-title`}
        >
          <h2
            id={`${id}-title`}
            className="text-base font-bold text-gray-900 dark:text-gray-100"
          >
            {current.title}
          </h2>
          {!showExample && (
            <ol key={current.title} className="mt-4 space-y-4">
              {current.steps.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 dark:bg-gray-900 dark:text-emerald-300 dark:ring-emerald-900"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <p className="pt-0.5 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
                    {step}
                  </p>
                </li>
              ))}
            </ol>
          )}
          {!showExample && current.note && (
            <p className="mt-4 rounded-xl border border-emerald-200 bg-white p-3 text-sm leading-relaxed text-gray-600 dark:border-emerald-900 dark:bg-gray-900 dark:text-gray-300">
              {current.note}
            </p>
          )}
          {current.example && (
            <>
              <button
                type="button"
                aria-expanded={showExample}
                aria-controls={`${id}-example`}
                onClick={() => setShowExample((value) => !value)}
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-800 dark:border-emerald-800 dark:text-emerald-200"
              >
                <PlayCircle size={18} aria-hidden="true" />
                {showExample ? 'Cerrar ejemplo' : 'Ver ejemplo paso a paso'}
              </button>
              <div id={`${id}-example`}>
                {showExample && (
                  <Suspense
                    fallback={
                      <p role="status" className="py-3 text-sm text-gray-500">
                        Cargando ejemplo…
                      </p>
                    }
                  >
                    <GuideExample key={current.title} task={current} />
                  </Suspense>
                )}
              </div>
            </>
          )}
        </section>
      </div>
      {guide.terms && (
        <details className="rounded-xl border border-gray-200 px-4 dark:border-gray-700">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 py-3 text-sm font-semibold text-gray-700 dark:text-gray-200">
            <HelpCircle size={17} aria-hidden="true" />
            Palabras que aparecen en esta sección
          </summary>
          <dl className="space-y-3 pb-4">
            {guide.terms.map(([term, meaning]) => (
              <div key={term}>
                <dt className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  {term}
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                  {meaning}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
        La guía explica el recorrido; los cambios se hacen en los formularios de
        la página. Si falta un botón, revisá el establecimiento seleccionado,
        tus permisos y las funciones de tu plan.
      </p>
    </div>
  );
}

export default function SectionGuide() {
  const { pathname } = useLocation();
  const guide = getSectionGuide(pathname);
  if (!guide) return null;
  return (
    <details
      key={pathname}
      data-guide-id={guide.id}
      className="section-guide group mb-6 rounded-2xl border border-emerald-200 bg-white dark:border-emerald-900 dark:bg-gray-900"
    >
      <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 sm:px-5">
        <span className="flex min-w-0 items-center gap-3">
          <BookOpen
            size={20}
            className="shrink-0 text-emerald-700 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>
            <span className="block text-sm font-semibold text-gray-900 dark:text-gray-100">
              Guía de {guide.title}
            </span>
            <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
              Empezar, administrar y resolver dudas
            </span>
          </span>
        </span>
        <span className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <span className="group-open:hidden">Abrir guía</span>
          <span className="hidden group-open:inline">Cerrar guía</span>
          <ChevronDown
            size={16}
            className="transition-transform group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </span>
      </summary>
      <GuideContent key={pathname} guide={guide} />
    </details>
  );
}
