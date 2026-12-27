import { ExternalLink } from 'lucide-react';

export default function GoogleEarthGuide({
  viewing = false,
  hasLocation = true,
}: {
  viewing?: boolean;
  hasLocation?: boolean;
}) {
  const steps = viewing
    ? [
        hasLocation
          ? [
              'Llevá el campo a Earth',
              'Descargá el KML de este campo. Abrí Google Earth y elegí Archivo → Importar archivo para cargarlo. El botón “Ver ubicación” lleva al lugar; el KML lleva el marcador o el contorno guardado.',
            ]
          : [
              'Buscá tu campo en Earth',
              'Usá “Marcar en Google Earth” y buscá el campo por lugar o coordenadas. Si aparece la pantalla inicial, elegí Explorar Earth.',
            ],
        [
          'Marcá o ajustá los límites',
          'En Earth, usá Agregar → Marcador para señalar un punto, o Agregar → Ruta o polígono para dibujar el borde del campo. Cerrá el polígono uniendo la última esquina con la primera.',
        ],
        [
          'Descargá tus cambios',
          'En Google Earth elegí Archivo → Exportar como KML. Guardá el archivo en tu dispositivo.',
        ],
        [
          'Volvé a AgroManager',
          'Elegí “Subir cambios de Google Earth” en esta ficha. Subí el archivo, revisá la vista previa y confirmá con “Guardar ubicación”.',
        ],
      ]
    : [
        [
          'Buscá tu campo en Earth',
          'Abrí Google Earth con el botón de arriba. Buscá tu campo por lugar o coordenadas; si aparece la pantalla inicial, elegí Explorar Earth.',
        ],
        [
          'Marcá el campo',
          'Usá Agregar → Marcador para un punto o Agregar → Ruta o polígono para el contorno. Marcá cada esquina y cerrá el polígono volviendo a la primera.',
        ],
        [
          'Exportá y volvé',
          'En Earth, elegí Archivo → Exportar como KML. Volvé a esta pestaña de AgroManager y subí el archivo abajo. Revisá el contorno antes de continuar.',
        ],
      ];

  return (
    <details className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
        {viewing
          ? 'Paso a paso: ver y marcar en Google Earth'
          : 'Paso a paso para marcarlo en Google Earth'}
      </summary>
      <ol className="mt-4 space-y-4">
        {steps.map(([title, description], index) => (
          <li key={title} className="flex gap-3">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {title}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                {description}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
        Los cambios de Earth se guardan en AgroManager cuando subís el archivo y
        confirmás. No se sincronizan automáticamente.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
        Estos pasos para dibujar corresponden a Earth web en computadora. Desde
        el celular podés subir el KML/KMZ que ya tengas.
      </p>
      <a
        className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-emerald-800 underline underline-offset-4 dark:text-emerald-200"
        href="https://developers.google.com/maps/documentation/earth/quickstart"
        target="_blank"
        rel="noopener noreferrer"
      >
        Ayuda de Google Earth <ExternalLink size={13} aria-hidden="true" />
        <span className="sr-only">(abre otra pestaña)</span>
      </a>
    </details>
  );
}
