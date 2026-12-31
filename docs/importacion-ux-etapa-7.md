# Etapa 7 — incorporación y uso cotidiano

## Bienvenida progresiva

Se reemplaza la bienvenida anterior, que obligaba a pasar por la creación de un campo y un tipo de cultivo, por tres recorridos:

1. **Comenzar desde cero:** nombre y hectáreas del campo. Primer lote y actividades productivas son opcionales. Ubicación, mapa, propietarios y demás información se completan posteriormente en Campos.
2. **Ya tengo datos en Excel o CSV:** abre el centro general ya implementado. No crea otro importador ni exige una plantilla.
3. **Explorar sin cargar datos:** permite recorrer la cuenta sin crear registros ficticios ni configurar actividades obligatorias.

Se consulta si ya existen campos y se propone revisarlos antes de crear otro. No se muestran los tres pasos como obligatorios en el dashboard: sus tarjetas son sugerencias y ahora incluyen una entrada directa para importar datos existentes.

El usuario revisa nombre, superficie, lote y actividades antes de confirmar. No se crean animales, siembras ni gastos automáticamente. Elegir actividades no cambia el perfil productivo global de la organización, sus permisos ni sus condiciones comerciales; se guarda únicamente en el campo creado.

La bienvenida se recuerda por usuario y organización en este navegador, no mediante una marca global compartida por todas las cuentas. Se puede volver a abrir con **Primeros pasos**. Los miembros no reciben el asistente de creación reservado al owner; las cuentas demo principales tampoco lo abren automáticamente. Si el navegador bloquea el almacenamiento, puede reaparecer al volver a entrar, pero no impide utilizar la plataforma.

## Guardado atómico y recuperación

`POST /api/campos/inicio` reutiliza los DTOs, `CamposService`, validaciones de plan y la infraestructura transaccional de confirmaciones existente. Exige owner, módulo Campos, contexto de organización, autenticación, protección de demo y clave UUID. No requiere migraciones.

El campo y su primer lote se guardan juntos: un fallo del lote o de su cupo revierte también el campo. Se admite que este primer lote cubra solo parte de la superficie, nunca más que el campo; no se altera la regla de otros recorridos que crean una división completa. No se guardan superficies cero ni se inventan datos.

Se verifica el nombre normalizado dentro de la organización y se revisan los cupos dentro de la transacción coordinada por organización. El hito de referido se procesa después del commit. Un error posterior a ese commit se recupera con la misma confirmación sin volver a crear campo o lote.

Ante una respuesta incierta, el asistente bloquea las correcciones y ofrece reintentar la misma clave y payload. No realiza reintentos automáticos. Si se sale de ese diálogo se advierte que hay que consultar Campos antes de volver a crear. Este formulario corto no guarda un borrador persistente; los borradores completos de importaciones siguen utilizando el centro existente.

El historial identifica esta operación como **Configuración inicial de campo**. Su reversión mantiene las reglas conservadoras del historial: puede bloquearse si existen un lote, actividades u otras dependencias; no fuerza borrados.

## Accesos cotidianos y ayuda

El layout reutiliza las secciones actuales a través de **Registrar información o importar planillas**, un desplegable accesible en cualquier sección de la organización. Incluye destinos para animales, siembras, tareas rurales, trabajos del equipo, ingresos/gastos, lluvias, insumos, maquinarias, tambo, avícola, frutihorticultura y yerba. Los miembros ven únicamente opciones acordes a sus módulos; las acciones reservadas al owner no se presentan como disponibles.

Estos accesos llevan a los formularios existentes, no crean formularios paralelos ni envían escrituras al navegar. La ayuda distingue un registro individual de una carga masiva y aclara que abrir una sección no guarda datos. La guía de importaciones utiliza el centro, las plantillas opcionales, la preparación de dependencias y los borradores ya implementados.

Las nuevas superficies tienen colores y bordes explícitos para claro/oscuro, controles con etiquetas, mensajes de error comprensibles y botones de altura cómoda. No se modifica la aplicación móvil nativa.

## Validación y límites del alcance

Pruebas del recorrido mínimo, lotes parciales, actividades explícitas, separación por usuario/organización, almacenamiento bloqueado, navegación según permisos, validación de DTOs, duplicados, rollback ante fallos, cupos e idempotencia con el servicio real de confirmaciones y una base simulada. Builds y pruebas generales se ejecutan sin conectar a producción.

No se amplían planes Free/Pro/Empresa, ni se añaden dependencias, migraciones o servicios externos. Tampoco se reemplazan todos los formularios existentes: esta etapa mejora el ingreso inicial y los accesos sin duplicarlos. La validación técnica de la etapa 8 se completó posteriormente; ver su documento. El piloto con productores y los controles en el despliegue real siguen siendo verificaciones de publicación, no pruebas ya realizadas.
