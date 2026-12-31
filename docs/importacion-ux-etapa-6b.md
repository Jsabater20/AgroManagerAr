# Etapa 6B — lotes e historiales ganaderos

Se agregan al centro cuatro cargas: lotes ganaderos activos, pesajes históricos, preñeces y controles históricos de lote. El catálogo ofrece 25 tipos. Reutilizan el lector, correspondencias, correcciones, exclusiones, borradores, cupos anticipados, confirmación idempotente e historial. No requieren migraciones.

Solo el owner puede confirmar estas nuevas cargas. Cada animal/lote se valida contra el establecimiento actual en el backend. La identificación por nombre o caravana permanece; las coincidencias ambiguas se resuelven explícitamente. Los pesajes y preñeces dependen de animales existentes; los controles, de lotes ganaderos existentes.

- Lotes: nombre único, sistema CRIA_PROPIA / INVERNADA_COMPRADA / FEEDLOT, cantidad inicial y fecha de ingreso. Pesos, costo de compra, ubicación y observaciones son opcionales. Crea grupos activos, no animales individuales, compras ni movimientos financieros.
- Pesajes: animal, fecha y peso. Un registro por animal y día; fechas posteriores o iguales al nacimiento, no futuras. Son históricos: no reemplazan Animal.peso. Las cargas operativas manuales conservan su comportamiento actual.
- Preñeces: hembra de especie compatible, fecha inicial, fecha estimada de parto y estado EN_CURSO / COMPLETADA / PERDIDA. No se calcula una fecha ni se genera una cría. Se rechazan duplicados y una segunda preñez activa.
- Controles: lote, fecha, cantidad observada, alimento y bajas explícitos. Peso promedio y observaciones opcionales. Pueden incorporar registros de lotes cerrados dentro de su período real. No cambian cantidades ni pesos actuales, ni cierran o venden lotes. No se sustituyen datos desconocidos por cero.

Los duplicados existentes y del archivo bloquean la confirmación hasta corregir/excluir filas; no se sobrescriben registros. El backend confirma cada grupo en una transacción. El historial aplica pertenencia por animal o lote para los registros sin organizacionId propio y mantiene la revisión de dependencias antes de una reversión.

Endpoints POST bajo `/api/importaciones/ganaderia/`: `lotes`, `pesajes`, `preneces`, `controles`. Mantienen protección de demo y auditoría. Los planes no se modifican: no se añaden límites comerciales nuevos a estos historiales, ni se omiten los controles existentes al crear animales individuales.

Los bloques 6C (lluvias medidas) y 6D (trabajos/costos vinculados) se completaron después de este bloque; ver sus documentos específicos. Después siguen 7 (incorporación y uso cotidiano) y 8 (validación integral).
