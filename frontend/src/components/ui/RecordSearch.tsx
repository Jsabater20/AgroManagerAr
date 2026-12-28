import { useId } from 'react';
import { Search, X } from 'lucide-react';

interface Props {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  count: number;
  total: number;
}

export default function RecordSearch({
  value,
  onChange,
  label,
  placeholder,
  count,
  total,
}: Props) {
  const id = useId();
  return (
    <div
      className="mb-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900"
      data-record-search
    >
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-gray-900 dark:text-gray-100"
      >
        {label}
      </label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
          <input
            id={id}
            type="search"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            aria-describedby={`${id}-count`}
            className="min-h-11 w-full min-w-0 rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-3 text-base text-gray-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-gray-600 dark:bg-gray-950 dark:text-gray-100 dark:focus:ring-emerald-900 sm:text-sm"
          />
        </div>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950"
          >
            <X size={16} aria-hidden="true" />
            Limpiar búsqueda
          </button>
        )}
        <p
          id={`${id}-count`}
          role="status"
          className="shrink-0 text-xs text-gray-500 dark:text-gray-400"
        >
          {count} de {total} registros
        </p>
      </div>
      {value.trim() && count === 0 && (
        <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
          No hay coincidencias. Probá otra identificación o limpiá los filtros.
        </p>
      )}
    </div>
  );
}
