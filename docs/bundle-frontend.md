# División del bundle frontend

La configuración usa build.rolldownOptions.output.codeSplitting, compatible con Vite 8:
https://vite.dev/guide/build#chunking-strategy

React/react-dom/scheduler permanecen juntos en vendor-react. Sentry se agrupa en vendor-monitoring, que depende de React y no del módulo principal.
Las rutas continúan cargándose de forma diferida. No se incrementó chunkSizeWarningLimit.

Medición del build local, tamaños sin comprimir:

- Entrada principal: 525,8 kB antes; 207,4 kB después.
- React: 189,6 kB.
- Monitorización: 136,1 kB.
- Chunk mayor: 423,4 kB; ningún JavaScript supera los 500 kB.

El build ejecuta scripts/check-bundle.mjs: comprueba tamaños, referencias del manifest y que dashboard, mapas y Excel no se carguen de forma anticipada en la entrada principal.
También puede ejecutarse npm run check:bundle después de generar dist.

Validación: build y 24 pruebas frontend correctos. Esto no sustituye una prueba visual del despliegue.
No incluir dist en Git; sí incluir vite.config.ts, package.json y el nuevo script de validación, además de los archivos nuevos de importaciones y la migración Prisma.
