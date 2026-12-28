import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Map,
  Layers,
  Sprout,
} from 'lucide-react';
import type { GuideTask } from '../../config/sectionGuides';

const examples = {
  campo: {
    label: 'Campo',
    source: 'Campos',
    action: 'Nuevo campo',
    fields: [
      ['Nombre', 'La Esperanza'],
      ['Superficie', '100 ha'],
      ['Actividad', 'Agricultura'],
    ],
    result: 'La Esperanza · 100 ha',
  },
  lote: {
    label: 'Lote',
    source: 'La Esperanza → Lotes',
    action: 'Agregar lote',
    fields: [
      ['Campo', 'La Esperanza'],
      ['Nombre', 'Lote Norte'],
      ['Superficie', '50 ha'],
    ],
    result: 'Lote Norte · 50 ha',
  },
  siembra: {
    label: 'Siembra',
    source: 'Siembras',
    action: 'Nueva siembra',
    fields: [
      ['Campo / Lote', 'La Esperanza / Lote Norte'],
      ['Cultivo', 'Maíz'],
      ['Fecha', 'La fecha en que sembraste'],
    ],
    result: 'Maíz · Lote Norte · En curso',
  },
} as const;

export default function GuideExample({ task }: { task: GuideTask }) {
  const [step, setStep] = useState(0);
  if (!task.example) return null;
  const example = examples[task.example];
  const last = step === task.steps.length - 1;
  const entities = [
    { id: 'campo', name: 'Campo', text: 'La Esperanza', Icon: Map },
    { id: 'lote', name: 'Lote', text: 'Lote Norte', Icon: Layers },
    { id: 'siembra', name: 'Siembra', text: 'Maíz', Icon: Sprout },
  ];
  return (
    <div
      className="mt-4 space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/20"
      aria-label={`Ejemplo de ${task.title.toLowerCase()}`}
    >
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
          Ejemplo guiado · sin sonido
        </p>
        <p className="mt-1 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
          Es un esquema para aprender. No crea ni modifica tus registros.
        </p>
      </div>
      <div
        className="grid gap-2 sm:grid-cols-3"
        aria-label="Cómo se relacionan los registros"
      >
        {entities.map(({ id, name, text, Icon }) => (
          <div
            key={id}
            className={`flex min-w-0 items-center gap-2 rounded-xl border p-3 ${id === task.example ? 'border-emerald-500 bg-white ring-1 ring-emerald-500 dark:bg-gray-900' : 'border-gray-200 bg-white/60 dark:border-gray-700 dark:bg-gray-900/50'}`}
          >
            <Icon
              size={18}
              className="shrink-0 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-gray-900 dark:text-gray-100">
                {name}
              </p>
              <p className="break-words text-xs text-gray-500 dark:text-gray-400">
                {text}
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div aria-live="polite" aria-atomic="true">
          <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            Paso {step + 1} de {task.steps.length}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-gray-800 dark:text-gray-200">
            {task.steps[step]}
          </p>
        </div>
        <div
          className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
          aria-label="Esquema ilustrativo"
        >
          <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-2 text-xs font-semibold text-gray-500 dark:border-gray-800 dark:text-gray-400">
            <span
              className="h-2 w-2 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            {example.source}
          </div>
          <div className="space-y-3 p-3">
            {step === 0 ? (
              <div className="rounded-lg border-2 border-dashed border-emerald-500 bg-emerald-50 p-4 text-center dark:bg-emerald-950/40">
                <p className="text-xs text-gray-600 dark:text-gray-300">
                  Buscá este botón en la página
                </p>
                <span className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white">
                  <ArrowRight size={15} aria-hidden="true" />
                  {example.action}
                </span>
              </div>
            ) : last ? (
              <div className="rounded-lg bg-emerald-50 p-4 dark:bg-emerald-950/40">
                <Check
                  size={22}
                  className="mb-2 text-emerald-700 dark:text-emerald-300"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  Así reconocerías el registro
                </p>
                <p className="mt-2 text-sm text-emerald-800 dark:text-emerald-200">
                  {example.result}
                </p>
              </div>
            ) : (
              <>
                <p className="text-xs font-bold text-gray-900 dark:text-gray-100">
                  Datos de ejemplo · {example.label}
                </p>
                {example.fields.map(([label, value]) => (
                  <div key={label}>
                    <p className="mb-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
                      {label}
                    </p>
                    <div className="break-words rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
                      {value}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-100 pt-3 dark:border-emerald-900">
        <button
          type="button"
          disabled={step === 0}
          onClick={() => setStep((value) => value - 1)}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-gray-600 disabled:opacity-40 dark:text-gray-300"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Anterior
        </button>
        <button
          type="button"
          onClick={() => setStep(last ? 0 : step + 1)}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          {last ? 'Volver a empezar' : 'Siguiente paso'}
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
