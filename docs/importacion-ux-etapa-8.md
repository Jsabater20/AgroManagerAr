# Etapa 8 — validación integral y cierre técnico

## Resultado

Se cierra la implementación técnica de las etapas 1 a 8 del recorrido de importación e incorporación web. Las comprobaciones locales pasan; no se conectó la aplicación a producción ni se ejecutaron migraciones, seeds, envíos de correo o cambios de planes.

Esto no certifica todos los módulos históricos de la aplicación ni sustituye una prueba con una base real en un entorno de ensayo. La revisión se concentra en los cambios de este ciclo y sus integraciones.

## Corrección detectada durante la revisión

El orden recomendado no contemplaba algunas dependencias que ya existían en los formularios y modelos. Se agregaron:

- Campos antes de cultivos frutihortícolas, cuadros de yerba y tareas rurales.
- Siembras históricas antes de trabajos y costos estimados que pueden referenciarlas.

Solo condiciona la organización de las hojas seleccionadas. No obliga a crear un campo que ya existe, no crea relaciones automáticamente ni cambia los permisos. Las cargas de costos reales siguen después de trabajos y egresos, y las cosechas después de sus destinos. Una prueba de regresión comprueba el orden y que ninguna hoja se pierda.

## Matriz de comprobaciones

| Área | Comprobación | Resultado local |
| --- | --- | --- |
| Contratos frontend/backend | 27 modos compartidos: plantilla real, preparación real de fila, API real y `ValidationPipe` con whitelist estricta del backend | Aprobado |
| Propiedades protegidas | Los DTOs rechazan `usuarioId` agregado al body de cada contrato | Aprobado |
| Pilotos animales/maquinarias | Pruebas específicas existentes de identidad, coincidencias, cupos y recuperación | Aprobado |
| Permisos y planes | Owner/miembro, módulos, establecimientos, Pro efectivo, beneficios y límites Free en las pruebas del ciclo | Aprobado |
| Atomicidad | Campo con lote y grupos de importación, rollback ante fallos, cuotas verificadas al confirmar | Aprobado con base simulada |
| Idempotencia | Recuperación de confirmaciones, claves originales y rechazo de claves reutilizadas con datos distintos | Aprobado |
| Borradores | Ámbito por usuario/organización, caducidad, conflictos entre pestañas y almacenamiento bloqueado | Aprobado |
| Historial y reversión | Pertenencia, dependencias posteriores y bloqueo de borrados inseguros | Aprobado con base simulada |
| Navegador | Bienvenida, carga CSV parcial, exclusiones, respuesta interrumpida, reintento, IndexedDB y miembro con acceso limitado | Aprobado en Chrome local |
| Presentación | Cambio claro/oscuro, capturas revisadas y ancho móvil web de 390 px sin desborde general del centro | Aprobado en el recorrido probado |
| Esquema | `prisma validate`, sin abrir conexiones de datos | Aprobado |
| Compilación | Backend Nest y frontend TypeScript/Vite | Aprobado |
| Código frontend modificado | ESLint en los archivos TypeScript/TSX del ciclo | Aprobado |
| Bundle | Verificación de rutas, referencias y presupuesto de chunks | Aprobado: 199 chunks; máximo 493.390 bytes |

Se ejecutaron **416 pruebas backend en 46 suites** y **137 pruebas frontend**, todas aprobadas. La suite de contratos utiliza los DTOs y transformadores reales; el adaptador HTTP está simulado y no procesa un Excel mediante una dependencia instalada en el backend. La lectura real de XLSX/CSV se verifica en las suites frontend y en el navegador.

Los mensajes de Resend no disponible de una prueba backend son escenarios de fallo simulados y esperados, no envíos intentados a clientes ni un error del resultado de la suite.

## Prueba reproducible en navegador

Con el frontend compilado, desde `frontend`:

```text
npm run test:import-browser
```

Requiere Node con `fetch` y `WebSocket` globales (la ejecución de esta etapa utiliza Node 22.14) y Chrome instalado. En Windows busca Chrome en su ubicación habitual; se puede indicar otra instalación con `CHROME_PATH`. El puerto local 5176 debe estar libre.

El script abre Vite Preview en loopback y Chrome headless con un perfil temporal propio, sin utilizar la sesión habitual del usuario. Intercepta las solicitudes de la aplicación y simula completamente la API; bloquea las demás solicitudes externas. No necesita Playwright, servicios pagos ni nuevas dependencias.

Comprueba específicamente:

1. Los tres caminos de bienvenida y que revisar datos no envía todavía una creación.
2. Creación conjunta simulada de campo y lote parcial.
3. Carga real de un CSV de dos filas, con una fila inválida excluida.
4. Respuesta HTTP 500 simulada después de confirmar; el reintento usa exactamente la misma clave y no duplica el registro.
5. Guardado real en IndexedDB, recarga y recuperación del resumen de filas confirmadas y pendientes.
6. Cambio de tema con diferencia efectiva de fondo y capturas de ambos modos.
7. Vista móvil web del centro y acceso de miembro, sin bienvenida de owner y con Finanzas como único destino permitido.
8. Ausencia de excepciones JavaScript en este recorrido.

Las capturas y el CSV ficticio quedan en una carpeta temporal `agromanager-stage8-*`, cuya ruta informa el script. No se guardan archivos de clientes en el repositorio.

## Repetir las comprobaciones técnicas

Desde `backend`:

```text
npm test -- --runInBand
npx prisma validate
npm run build
```

Desde `frontend`:

```text
npm run test:ux
npm run build
npm run test:import-browser
```

El build frontend ya incluye la comprobación de chunks. El test de contratos backend lee los contratos TypeScript del frontend dentro de este monorepo; no necesita instalar nuevas dependencias de Excel en el backend.

## Controles antes de publicar

- Incluir en Git tanto los archivos modificados como los nuevos de las etapas anteriores. No se generó un commit ni se hizo push automáticamente.
- Probar el mismo build en un entorno de ensayo con una cuenta Free, una Pro y una Empresa, sin usar datos comerciales reales. Confirmar una carga pequeña, revisar el registro y recuperar sus pendientes.
- Verificar allí el estado de las migraciones ya existentes y el respaldo de la base. Esta etapa no agrega ninguna migración y no intenta reparar el historial de una base remota.
- Comprobar las variables y el origen CORS del despliegue real. Un build local aprobado no prueba la configuración de Railway/Vercel.
- Hacer un piloto con productores: medir el inicio, una actividad cotidiana y una importación sencilla. No se afirma haber validado objetivos de dos minutos, treinta segundos o cinco minutos con personas reales.

No se amplía el alcance a la app móvil nativa, fotografías/PDF, migración de unidades, importaciones sin confirmación ni un rediseño de todos los formularios históricos. Las limitaciones declaradas por cada módulo y la reversión conservadora siguen vigentes.

El ciclo de desarrollo queda cerrado técnicamente; los controles con personas y despliegue real son verificaciones de publicación, no nuevas funcionalidades pendientes ni pruebas ya realizadas.
