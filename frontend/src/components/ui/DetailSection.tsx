import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export default function DetailSection({ title, description, children, defaultOpen = false }: {
  title: string;
  description?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [loaded, setLoaded] = useState(defaultOpen);
  return (
    <details open={defaultOpen || undefined} onToggle={(event) => { if (event.currentTarget.open) setLoaded(true); }} className="detail-section group rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600">
        <span><span className="block text-base font-semibold text-gray-900">{title}</span>{description && <span className="mt-1 block text-sm text-gray-500">{description}</span>}</span>
        <ChevronDown size={19} className="shrink-0 text-gray-500 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      {loaded && <div className="space-y-5 border-t border-gray-100 p-4 sm:p-5">{children}</div>}
    </details>
  );
}
