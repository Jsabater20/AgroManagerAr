export interface GuideTask {
  title: string;
  steps: readonly string[];
  note?: string;
  example?: 'campo' | 'lote' | 'siembra';
}
export interface SectionGuide {
  id: string;
  title: string;
  purpose: string;
  tasks: readonly GuideTask[];
  terms?: readonly (readonly [string, string])[];
}
const task = (title: string, ...steps: string[]): GuideTask => ({
  title,
  steps,
});
const guide = (
  id: string,
  title: string,
  purpose: string,
  tasks: GuideTask[],
  terms?: SectionGuide['terms'],
): SectionGuide => ({ id, title, purpose, tasks, terms });
const terrainTerms = [
  ['Campo', 'Es el establecimiento completo, por ejemplo La Esperanza.'],
  [
    'Lote',
    'Es una parte del campo, por ejemplo Lote Norte. Un campo puede tener varios lotes.',
  ],
  ['Hectárea (ha)', 'Es una medida de superficie: 1 ha equivale a 10.000 m².'],
  [
    'Siembra',
    'Es el registro de un cultivo, en un lote y una fecha. No es lo mismo que el lote.',
  ],
] as const;

export const sectionGuides: Record<string, SectionGuide> = {
  importaciones: guide(
    'importaciones',
    'Importar mis planillas',
    'Traé datos existentes sin cargarlos uno por uno, respetando el orden de los registros relacionados.',
    [
      task('Preparar una carga',
        'Elegí el tipo de información que querés cargar.',
        'Subí tus archivos Excel o CSV al centro; revisá las hojas sugeridas y sus destinos.',
        'Podés usar tu propia planilla; si descargás una plantilla opcional, reemplazá su fila ficticia.'),
      task('Revisar y confirmar',
        'Resolvé los registros relacionados que falten con el orden recomendado antes de confirmar.',
        'Ajustá las columnas y corregí o excluí filas. Guardá un borrador si necesitás continuar otro día.',
        'Corregí las filas señaladas, confirmá la carga y revisá el resumen.'),
    ],
  ),
  dashboard: guide(
    'dashboard',
    'Inicio',
    'Empezá con una sola cosa. Podés completar el resto cuando lo necesites.',
    [
      task(
        'Empezar desde cero',
        'Abrí Campos desde el menú y creá tu primer campo.',
        'Dentro del campo, agregá un lote si vas a registrar siembras.',
        'Para agricultura, cargá un tipo de cultivo y después una siembra. Para otras actividades, abrí su sección: Ganadería, Tambo, Avícola, Yerba o Frutihorticultura.',
        'Usá Tareas para anotar el próximo trabajo. No necesitás cargar todas las secciones juntas.',
      ),
      task(
        'Revisar el día',
        'Mirá los pendientes y avisos de Inicio.',
        'Abrí el registro relacionado para conocer el detalle.',
        'Después de hacer el trabajo, actualizá su estado en la sección correspondiente.',
      ),
      task(
        'Encontrar y administrar datos',
        'Abrí el menú y elegí la sección del dato que buscás. También podés usar Buscar.',
        'Si trabajás con varios establecimientos, comprobá el nombre seleccionado arriba.',
        'Las altas, cambios y bajas se hacen en cada sección. En esta guía podés elegir la acción que necesitás.',
      ),
    ],
    terrainTerms,
  ),
  campos: guide(
    'campos',
    'Campos y lotes',
    'Primero registrá el establecimiento; después agregá sus sectores.',
    [
      {
        ...task(
          'Crear un campo',
          'Elegí Nuevo campo.',
          'Escribí un nombre reconocible, por ejemplo La Esperanza, y la superficie en hectáreas.',
          'En Ubicación podés marcar un punto, dibujar el contorno o subir un KML/KMZ de Google Earth. Si elegís Omitir, seguís sin ubicación.',
          'Agregá lotes si ya los conocés, o elegí Omitir para hacerlo después. Revisá que sus superficies sumen el total del campo.',
          'Elegí la actividad y presioná Crear campo. Al finalizar, usá Ir al campo para abrir su ficha.',
        ),
        example: 'campo',
        note: 'Para guardar necesitás una superficie de al menos 0,1 ha. Si usás un dibujo, “Usar esta superficie” copia su estimación al formulario.',
      },
      {
        ...task(
          'Agregar lotes',
          'Abrí el campo desde su tarjeta.',
          'En la sección Lotes elegí Agregar lote.',
          'Completá el nombre del sector y sus hectáreas. Ejemplo: Lote Norte, 50 ha.',
          'Confirmá con Agregar. Abrí el lote para consultar sus siembras.',
        ),
        example: 'lote',
      },
      task(
        'Editar o eliminar un campo',
        'Abrí la ficha del campo que querés modificar.',
        'Para corregirlo, elegí Editar, cambiá los datos y guardá.',
        'Para borrarlo, elegí Eliminar campo y leé la confirmación antes de aceptar.',
        'Eliminar un campo también borra sus lotes y los registros agrícolas asociados, incluidas siembras, aplicaciones y cosechas. Usá Cancelar si lo que necesitabas era corregir un dato.',
      ),
      task(
        'Usar Google Earth',
        'Durante la creación abrí Google Earth desde Ubicación. En un campo ya creado, buscá Tu campo en Google Earth.',
        'Para ver un contorno en Earth, descargá el KML e importalo allí. El enlace de ubicación solo abre la zona.',
        'Después de marcar o corregir el campo en Earth, exportá el KML y subilo a AgroManager.',
        'Revisá el mapa antes de confirmar. En la ficha, elegí Guardar ubicación para aplicar los cambios.',
      ),
    ],
    terrainTerms,
  ),
  campo: guide(
    'campo',
    'Detalle del campo',
    'Acá administrás un establecimiento y sus lotes.',
    [
      {
        ...task(
          'Crear un lote en este campo',
          'Buscá el cuadro Lotes y elegí Agregar lote.',
          'Escribí el nombre del sector, por ejemplo Lote Norte, y su superficie en ha.',
          'Presioná Agregar y comprobá que aparezca en la lista.',
          'Tocá el lote para consultar su historial. Para registrar una siembra, vas a necesitar también un tipo de cultivo.',
        ),
        example: 'lote',
      },
      task(
        'Corregir los datos del campo',
        'Presioná Editar junto al nombre del campo.',
        'Cambiá el nombre, la superficie, la ubicación u otro dato disponible.',
        'Revisá lo escrito y guardá. Cancelar cierra el formulario sin aplicar los cambios.',
      ),
      task(
        'Actualizar la ubicación',
        'En Tu campo en Google Earth, abrí Earth para trabajar allí o subí un archivo que ya tengas.',
        'Elegí Subir cambios de Google Earth y cargá el KML/KMZ.',
        'Revisá el contorno o marcador y confirmá con Guardar ubicación. Esta acción conserva las hectáreas del campo.',
      ),
      task(
        'Eliminar y entender el alcance',
        'Elegí Eliminar campo únicamente si querés borrar el establecimiento completo.',
        'La eliminación también borra sus lotes, siembras, aplicaciones y cosechas relacionadas; leé el aviso de la pantalla.',
        'La lista de lotes actual permite agregarlos y consultarlos. No tiene un botón para editar o eliminar un lote individual: no borres todo el campo para corregir un sector.',
      ),
      task(
        'Ver equipo y prevención',
        'Desplegá Más información del campo.',
        'Consultá responsables, prevención hídrica, alertas de lluvia y actividad reciente.',
        'Las opciones para modificar esa información dependen de los permisos y del plan de la cuenta.',
      ),
    ],
    terrainTerms,
  ),
  lote: guide(
    'lote',
    'Detalle del lote',
    'Un lote es un sector del campo. Esta ficha reúne su historial.',
    [
      {
        ...task(
          'Registrar una siembra',
          'Presioná Nueva siembra. Se abre la sección Siembras.',
          'Elegí Nueva siembra en esa sección y seleccioná el campo y este lote.',
          'Elegí el tipo de cultivo y la fecha. Completá los demás datos que conozcas.',
          'Guardá y volvé a esta ficha para ver el registro en el historial.',
        ),
        example: 'siembra',
      },
      task(
        'Consultar producción y aplicaciones',
        'Revisá las siembras listadas para este lote.',
        'Consultá sus cosechas y aplicaciones de insumos.',
        'Los totales de kg y rendimiento se calculan con los registros cargados. Si están vacíos, empezá por registrar la actividad.',
      ),
      task(
        'Agregar otro lote o corregir datos',
        'Usá Volver al campo para abrir el establecimiento.',
        'Para otro sector, elegí Agregar lote en el campo.',
        'Esta ficha es de consulta y no ofrece edición o eliminación individual del lote. Para actualizar una siembra, entrá a Siembras y usá sus acciones disponibles.',
      ),
    ],
    terrainTerms,
  ),
  cultivos: guide(
    'cultivos',
    'Tipos de cultivo',
    'Prepará los nombres de los cultivos que después vas a elegir en Siembras.',
    [
      task(
        'Crear un tipo de cultivo',
        'Elegí Nuevo cultivo.',
        'Escribí el nombre, por ejemplo Maíz. Agregá una descripción si te ayuda.',
        'Guardá y comprobá que figure en la lista.',
      ),
      task(
        'Usarlo y quitar uno que sobra',
        'Para registrar dónde y cuándo sembraste, abrí Siembras y elegí este tipo de cultivo.',
        'Para quitar un tipo, usá la papelera de su fila y revisá la confirmación.',
        'Esta pantalla no tiene edición del nombre. Si un registro está vinculado a una siembra o el sistema impide borrarlo, revisá esa relación antes de seguir; no lo dupliques sin necesidad.',
      ),
    ],
    [
      [
        'Tipo de cultivo',
        'Es el nombre del cultivo. No incluye todavía un campo, lote ni fecha.',
      ],
    ],
  ),
  siembras: guide(
    'siembras',
    'Siembras y cosechas',
    'Registrá lo sembrado y seguí su evolución sin volver a cargar el lote.',
    [
      {
        ...task(
          'Crear una siembra',
          'Antes de empezar, creá un campo y al menos un lote en Campos. Registrá también el cultivo en Tipos de cultivo.',
          'Elegí Nueva siembra.',
          'Seleccioná el campo, después el lote y el tipo de cultivo.',
          'Indicá la fecha de siembra. Si corresponde, completá densidad, observaciones y campaña.',
          'Guardá y buscá la nueva fila en la lista. Si no la ves, limpiá los filtros.',
        ),
        example: 'siembra',
      },
      task(
        'Registrar un insumo aplicado',
        'Buscá la siembra. Las acciones Insumo y Cosecha aparecen cuando está En curso.',
        'Elegí Insumo y seleccioná un producto previamente registrado en Insumos.',
        'Completá fecha, dosis y los demás datos del formulario. Respetá la unidad del producto.',
        'Confirmá la aplicación y consultala también desde el historial del lote.',
      ),
      task(
        'Cargar una cosecha',
        'En una siembra En curso, elegí Cosecha.',
        'Completá la fecha y los valores de producción solicitados, prestando atención a kg y kg/ha.',
        'Guardá la cosecha. Una siembra puede reunir más de un registro de cosecha.',
        'Si terminó su ciclo, revisá además el estado de la siembra.',
      ),
      task(
        'Cambiar el estado o revisar un error',
        'Tocá el estado de la fila para abrir Cambiar estado.',
        'Elegí el estado que corresponda: En curso, Cosechada o Perdida. Confirmá el cambio.',
        'La pantalla actual no ofrece editar todos los datos ni eliminar una siembra individual. Para otros cambios, revisá el caso con la persona que administra el establecimiento.',
        'Si no aparece un registro, comprobá los filtros, el lote y el establecimiento seleccionado.',
      ),
    ],
    [
      ...terrainTerms,
      [
        'kg/ha',
        'Es la producción en kilos por cada hectárea. No es el total de kilos cosechados.',
      ],
    ],
  ),
  insumos: guide(
    'insumos',
    'Insumos',
    'Armá el catálogo de productos que usás en las aplicaciones.',
    [
      task(
        'Crear un insumo',
        'Elegí Nuevo insumo.',
        'Completá nombre, tipo y unidad de medida. Ejemplo: Fertilizante A, Fertilizante, kg.',
        'Agregá una descripción si corresponde y guardá.',
      ),
      task(
        'Usar o quitar un producto',
        'Para registrar una aplicación, entrá a Siembras y elegí Insumo en la fila correspondiente.',
        'Podés filtrar el catálogo por tipo para encontrar un producto.',
        'Para borrarlo, usá Eliminar en su fila y confirmá después de revisar el nombre.',
        'Este catálogo no ofrece edición ni control de stock. Las cantidades aplicadas se registran en la siembra; si una eliminación es rechazada, revisá sus vínculos.',
      ),
    ],
  ),
  ganado: guide(
    'ganado',
    'Ganadería',
    'Elegí si vas a seguir un grupo de animales o una identificación individual.',
    [
      task(
        'Crear un rodeo o lote ganadero',
        'Elegí Nuevo rodeo o lote.',
        'Completá nombre, etapa productiva, cantidad inicial y fecha de ingreso.',
        'Si los conocés, agregá peso promedio, ubicación y costo de compra. Confirmá con Crear lote.',
      ),
      task(
        'Registrar animales y controles',
        'Para un animal individual, elegí Nuevo animal y completá nombre, especie, sexo y categoría.',
        'Asocialo a un lote ganadero cuando corresponda.',
        'Usá Pesos y las opciones de preñez del animal para sumar seguimiento. En el grupo, cargá controles de cabezas, peso, alimento y bajas.',
      ),
      task(
        'Cerrar o eliminar registros',
        'Si el grupo salió o se vendió, usá Cerrar y completá fecha e importe cuando corresponda. Cerrar representa un egreso real.',
        'La papelera elimina el registro indicado. Revisá el nombre y el aviso antes de confirmar: eliminar un lote ganadero también quita sus controles.',
        'Para quitar un dato de seguimiento, usá la eliminación disponible junto a ese registro. Cancelá si elegiste otro animal o lote.',
      ),
    ],
    [
      [
        'Lote ganadero',
        'Es un grupo de animales. Es distinto del lote de terreno que creás en Campos.',
      ],
    ],
  ),
  tareas: guide(
    'tareas',
    'Tareas',
    'Anotá el próximo trabajo, su fecha y el avance.',
    [
      task(
        'Crear una tarea',
        'Elegí Nueva tarea y escribí una acción concreta, por ejemplo Revisar alambrado norte.',
        'Completá fecha, prioridad y campo si corresponde.',
        'Guardá y revisá que aparezca en la lista.',
      ),
      task(
        'Editar y actualizar el avance',
        'Usá Editar en la fila para corregir los datos y guardá.',
        'Tocá el estado para indicar el avance real del trabajo.',
        'Usá los filtros para separar lo pendiente de lo terminado. Si necesitás asignar personas, entrá a Equipo.',
      ),
      task(
        'Eliminar una tarea',
        'Buscá la tarea y revisá su título.',
        'Elegí Eliminar y leé la confirmación.',
        'Si el trabajo se hizo, actualizá su estado en lugar de borrarlo. Así conservás el historial.',
      ),
    ],
  ),
  maquinarias: guide(
    'maquinarias',
    'Maquinarias',
    'Registrá cada equipo y abrí su ficha para seguir gastos y mantenimiento.',
    [
      task(
        'Crear una maquinaria',
        'Elegí Nueva maquinaria.',
        'Completá los datos del equipo y un nombre que lo distinga, por ejemplo Tractor 01.',
        'Guardá y abrí su ficha desde la lista.',
      ),
      task(
        'Administrar un equipo',
        'Abrí la maquinaria para consultar sus datos.',
        'En la ficha usá Editar para corregirla, Registrar mantenimiento para una intervención y Registrar gasto para un costo.',
        'Usá la papelera solo para borrar el registro señalado. Eliminar la maquinaria completa también afecta a sus registros; revisá el aviso.',
      ),
    ],
  ),
  maquinaria: guide(
    'maquinaria',
    'Detalle de maquinaria',
    'Mantené juntos los datos técnicos, los servicios y los gastos del equipo.',
    [
      task(
        'Registrar un mantenimiento',
        'Elegí Registrar mantenimiento.',
        'Completá el tipo de trabajo, la fecha y los demás datos solicitados.',
        'Guardá y comprobá que el servicio aparezca en su historial.',
      ),
      task(
        'Agregar gastos o corregir la ficha',
        'Usá Registrar gasto para cargar fecha, concepto e importe del costo.',
        'Para cambiar los datos del equipo elegí Editar.',
        'Consultá cada historial antes de cargar otra vez el mismo gasto o servicio.',
      ),
      task(
        'Eliminar registros',
        'La papelera junto a un gasto se refiere a ese gasto.',
        'El botón Eliminar de la cabecera se refiere a la maquinaria completa.',
        'Leé la confirmación y cancelá si no coincide con lo que querés quitar.',
      ),
    ],
  ),
  finanzas: guide(
    'finanzas',
    'Ingresos y gastos',
    'Registrá una entrada o salida de dinero por cada movimiento real.',
    [
      task(
        'Crear un movimiento',
        'Elegí Registrar movimiento.',
        'Seleccioná ingreso o egreso. Completá importe, fecha, categoría y concepto.',
        'Asociá el campo si corresponde y guardá.',
      ),
      task(
        'Corregir o eliminar',
        'Buscá el movimiento; usá los filtros de período o tipo si hace falta.',
        'Elegí Editar para corregir el registro y guardá.',
        'Para quitar un duplicado o error, usá Eliminar y confirmá. No borres un gasto real para mejorar el saldo.',
      ),
      task(
        'Entender el balance',
        'Elegí el período que querés revisar.',
        'Compará ingresos, egresos y saldo.',
        'Si el total no coincide, revisá fechas, importes, filtros y registros duplicados antes de cargar un ajuste.',
      ),
    ],
    [
      ['Ingreso', 'Dinero que entra.'],
      ['Egreso', 'Dinero que sale, por ejemplo una compra.'],
      ['Saldo', 'Ingresos menos egresos del período seleccionado.'],
    ],
  ),
  campanias: guide(
    'campanias',
    'Campañas',
    'Agrupá las siembras que querés analizar en una misma temporada.',
    [
      task(
        'Crear y completar una campaña',
        'Elegí Nueva campaña.',
        'Dale un nombre reconocible y completá las fechas y datos solicitados.',
        'Guardá. Usá Asignar siembras para vincular los registros de esa temporada.',
      ),
      task(
        'Editar, consultar o eliminar',
        'Abrí la campaña para consultar sus siembras.',
        'Usá la acción de edición de la tarjeta para corregir sus datos.',
        'La papelera quita la campaña. Leé la confirmación y revisá antes las siembras que agrupa; no la confundas con borrar una siembra.',
      ),
    ],
    [
      [
        'Campaña',
        'Es una agrupación por temporada, por ejemplo 2026/2027. No es un campo ni un lote.',
      ],
    ],
  ),
  clima: guide(
    'clima',
    'Clima y lluvias',
    'Consultá el pronóstico y registrá por separado la lluvia que mediste.',
    [
      task(
        'Consultar el pronóstico',
        'Elegí el campo.',
        'Si falta ubicación, abrí su ficha en Campos y guardá un punto o contorno.',
        'Revisá el pronóstico y su fecha. Si falla la consulta, volvé a intentarlo desde la pantalla.',
      ),
      task(
        'Registrar y corregir una lluvia',
        'Elegí Registrar lluvia para el campo seleccionado.',
        'Completá fecha y milímetros medidos. Podés indicar lote y observaciones.',
        'Guardá y consultá el historial con el período adecuado.',
        'Para corregir una medición, usá Corregir registro cuando tengas ese permiso y guardá la corrección. Esta pantalla no ofrece eliminación de lluvias individuales.',
      ),
    ],
    [
      ['Pronóstico', 'Estimación de lo que puede pasar.'],
      [
        'Lluvia registrada',
        'Medición real que cargaste, expresada en milímetros (mm).',
      ],
    ],
  ),
  produccion: guide(
    'produccion',
    'Resumen de producción',
    'Revisá los resultados que cargaste en cada actividad.',
    [
      task(
        'Entender los resultados',
        'Revisá qué actividad y establecimiento estás consultando.',
        'Leé cada indicador con su unidad: kilos, litros, huevos u otra.',
        'Abrí la actividad correspondiente para consultar el detalle.',
      ),
      task(
        'Agregar o corregir los datos de origen',
        'Las siembras y cosechas agrícolas se cargan en Siembras.',
        'La leche se registra en Tambo, los huevos en Avícola y las otras cosechas en su actividad.',
        'Si un total parece incorrecto, revisá esos registros. Este resumen no tiene una alta o baja independiente.',
      ),
    ],
  ),
  rentabilidad: guide(
    'rentabilidad',
    'Rentabilidad',
    'Compará costos e ingresos del alcance que seleccionaste.',
    [
      task(
        'Leer una comparación',
        'Seleccioná los filtros y el período disponibles.',
        'Revisá qué costos, ingresos y producción incluye el resultado.',
        'Compará períodos equivalentes y comprobá que no falten cargas.',
      ),
      task(
        'Corregir un resultado',
        'Revisá los movimientos en Finanzas y los registros productivos de origen.',
        'Corregí allí el dato cuando la sección permita editarlo.',
        'Volvé a Rentabilidad y revisá otra vez los mismos filtros. El informe no se edita ni se borra como un registro.',
      ),
    ],
    [
      [
        'Margen',
        'Diferencia entre los ingresos y los costos incluidos en el análisis.',
      ],
    ],
  ),
  reportes: guide(
    'reportes',
    'Reportes',
    'Consultá y descargá la información que necesitás, de a un informe por vez.',
    [
      task(
        'Consultar y exportar',
        'Elegí el informe o categoría que querés revisar.',
        'Aplicá los filtros disponibles y comprobá período, campo y unidades.',
        'Usá la opción de exportación habilitada para tu cuenta. Revisá el archivo descargado.',
      ),
      task(
        'Resolver un informe vacío o incorrecto',
        'Limpiá los filtros y comprobá el establecimiento seleccionado.',
        'Revisá si existen registros en la sección de origen, por ejemplo Siembras o Finanzas.',
        'Creá o corregí el dato en esa sección. Exportar no crea registros nuevos y este informe no se elimina como una ficha.',
      ),
    ],
  ),
  calculos: guide(
    'calculos',
    'Calculadoras',
    'Elegí la cuenta que necesitás. Calcular no registra una actividad del campo.',
    [
      task(
        'Hacer una estimación',
        'Elegí la calculadora de siembra, aplicaciones, fertilización, maquinaria, ganadería o economía.',
        'Ingresá los datos y respetá las unidades de cada casillero.',
        'Revisá el resultado. Guardalo si esa opción está habilitada en tu cuenta.',
      ),
      task(
        'Cambiar datos y consultar cálculos',
        'Podés corregir los valores para comparar otra alternativa.',
        'Consultá Historial para volver a un cálculo guardado.',
        'Para registrar una siembra o un gasto real, entrá a su sección: el cálculo no lo crea automáticamente.',
      ),
    ],
  ),
  miembros: guide(
    'miembros',
    'Equipo',
    'Invitar a alguien, darle acceso y asignarle trabajo son pasos distintos.',
    [
      task(
        'Armar el equipo',
        'Si sos propietario, elegí Invitar al equipo y enviá una invitación.',
        'Revisá las secciones y campos a los que tendrá acceso en Administración del personal.',
        'Después, usá Asignar trabajo para indicar qué debe hacer y para cuándo.',
      ),
      task(
        'Seguir los trabajos',
        'Abrí Seguimiento del equipo para ver el avance.',
        'Si sos integrante, entrá a tus tareas asignadas y actualizá los trabajos que te correspondan.',
        'Si no ves una opción, pedí al propietario que revise tus permisos. La guía no habilita funciones de otra cuenta.',
      ),
    ],
  ),
  invitar: guide(
    'invitar',
    'Invitar al equipo',
    'La invitación permite que otra persona se sume a tu establecimiento.',
    [
      task(
        'Enviar y revisar una invitación',
        'Completá el correo de la persona y los datos del cargo solicitados.',
        'Revisá el destinatario y enviá la invitación.',
        'Consultá las invitaciones pendientes. Podés reenviar o cancelar una desde su fila.',
      ),
      task(
        'Activar, desactivar o quitar un integrante',
        'Revisá los miembros actuales y la persona que querés administrar.',
        'Usá Activar o Desactivar para cambiar su acceso, o Eliminar miembro para quitarlo.',
        'Leé la confirmación. Para elegir sus campos y módulos, entrá a Administración del personal.',
      ),
    ],
  ),
  personal: guide(
    'personal',
    'Administración del personal',
    'Definí qué campos y secciones puede usar cada integrante.',
    [
      task(
        'Asignar campos y módulos',
        'Buscá a la persona por nombre o correo.',
        'Elegí Editar campos, seleccioná los campos correspondientes y guardá.',
        'Usá Configurar módulos para definir las secciones que puede utilizar y guardá esos cambios.',
      ),
      task(
        'Quitar un acceso',
        'Abrí la configuración de la persona y revisá sus asignaciones actuales.',
        'Quitá solo el campo o módulo que ya no necesita y guardá.',
        'Si necesitás sacar a la persona del establecimiento, usá Eliminar miembro y leé la confirmación.',
      ),
    ],
  ),
  asignar: guide(
    'asignar',
    'Asignar un trabajo',
    'Explicá qué tiene que hacer la persona, dónde y para cuándo.',
    [
      task(
        'Crear una asignación',
        'Elegí a la persona o equipo disponible.',
        'Escribí un título concreto y una descripción del trabajo.',
        'Completá fecha, campo o recurso y los demás datos solicitados. Confirmá la asignación.',
      ),
      task(
        'Administrar el avance',
        'Abrí Seguimiento del equipo para revisar el trabajo.',
        'Consultá sus observaciones y los estados disponibles antes de volver a asignarlo.',
        'Si la persona no figura, revisá que haya aceptado la invitación y tenga los accesos necesarios.',
      ),
    ],
  ),
  seguimiento: guide(
    'seguimiento',
    'Seguimiento del equipo',
    'Revisá lo asignado y el avance sin cargar otra vez el mismo trabajo.',
    [
      task(
        'Encontrar y revisar un trabajo',
        'Elegí la persona o los filtros disponibles.',
        'Abrí el trabajo para consultar descripción, fecha y avance.',
        'Usá las acciones habilitadas para tu rol para actualizarlo o sumar una observación.',
      ),
      task(
        'Cambiar una asignación',
        'Revisá primero quién es el responsable y el estado actual.',
        'Usá las acciones que muestre el detalle; si no aparece una opción, pedí al propietario que revise el acceso.',
        'Para un trabajo nuevo, volvé a Asignar trabajo. No crees un duplicado para cambiar su avance.',
      ),
    ],
  ),
  frutihorticultura: guide(
    'frutihorticultura',
    'Frutihorticultura',
    'Separá cada unidad o ciclo productivo para seguir su cosecha.',
    [
      task(
        'Crear un cultivo',
        'Elegí Nuevo cultivo y seleccioná el campo y, si corresponde, el lote.',
        'Indicá nombre de la unidad, especie, sistema y fecha de inicio.',
        'Completá superficie, plantas u otros datos que conozcas y elegí Guardar cultivo.',
      ),
      task(
        'Registrar cosecha y actualizar el estado',
        'Elegí Registrar cosecha en la tarjeta del cultivo.',
        'Completá fecha, kilos de primera, segunda y descarte; agregá destino si corresponde.',
        'Guardá y revisá el acumulado. Cambiá el estado con el selector de la tarjeta cuando corresponda.',
        'Esta pantalla no ofrece edición completa ni eliminación del cultivo. No confundas cambiar su estado con borrar el historial.',
      ),
    ],
  ),
  tambo: guide(
    'tambo',
    'Tambo',
    'Registrá cada ordeñe y consultá los litros acumulados.',
    [
      task(
        'Crear un registro de ordeñe',
        'Elegí Registrar ordeñe.',
        'Completá fecha, turno y litros. La vaca es opcional si no llevás identificación individual.',
        'Agregá observaciones si corresponde y guardá.',
      ),
      task(
        'Consultar o quitar un registro',
        'Revisá el historial y las fechas antes de cargar otra vez el mismo ordeñe.',
        'Para quitar un registro incorrecto, usá su papelera y la confirmación que muestre la pantalla.',
        'No hay edición del ordeñe en esta vista. Si vas a reemplazar uno, anotá sus datos correctos antes de quitar el equivocado.',
      ),
    ],
  ),
  avicola: guide(
    'avicola',
    'Avícola',
    'Primero creá el galpón; después sumá sus registros diarios.',
    [
      task(
        'Crear un galpón',
        'Elegí Nuevo galpón.',
        'Completá nombre, tipo y capacidad si la conocés.',
        'Confirmá con Crear galpón.',
      ),
      task(
        'Registrar producción y quitar errores',
        'En el galpón, abrí la carga de un registro diario.',
        'Completá fecha, aves presentes, huevos, mortandad, alimento y peso cuando corresponda. Guardá el registro.',
        'Revisá las últimas cargas de la tarjeta. La papelera junto a un registro quita esa carga, no el galpón completo.',
        'Esta vista no ofrece edición completa ni eliminación del galpón.',
      ),
    ],
  ),
  yerba: guide(
    'yerba',
    'Yerba mate',
    'Un cuadro identifica la plantación; las cosechas se agregan después.',
    [
      task(
        'Crear un cuadro',
        'Elegí Nuevo cuadro y seleccioná el campo.',
        'Completá nombre, superficie, edad y lote si corresponde.',
        'Elegí Guardar cuadro y revisá su tarjeta.',
      ),
      task(
        'Agregar o eliminar una cosecha',
        'En el cuadro, elegí Registrar cosecha.',
        'Indicá fecha, kilos de hoja verde y, si corresponde, kilos de yerba canchada y jornales.',
        'Guardá y revisá el historial. Para quitar una cosecha incorrecta usá su papelera.',
        'Esta pantalla no ofrece edición completa ni baja del cuadro; eliminar una cosecha afecta solo a ese registro.',
      ),
    ],
  ),
  atencion: guide(
    'atencion',
    'Qué necesita atención',
    'Empezá por un pendiente y abrí su registro antes de decidir qué hacer.',
    [
      task(
        'Revisar y resolver un pendiente',
        'Leé el motivo, la prioridad y el campo del aviso.',
        'Abrí el registro o sección relacionada.',
        'Registrá el trabajo o actualizá su estado allí. Revisá después si el pendiente sigue vigente.',
      ),
      task(
        'Entender un aviso que sigue apareciendo',
        'Comprobá las fechas y el estado del registro de origen.',
        'Una alerta no se resuelve por cerrar la guía ni por mirar el resumen.',
        'Si falta corregir un dato, hacelo en la sección correspondiente usando sus acciones disponibles.',
      ),
    ],
  ),
  alertas: guide(
    'alertas',
    'Alertas',
    'Los avisos ayudan a priorizar una revisión del campo.',
    [
      task(
        'Consultar y actuar',
        'Filtrá los avisos por campo o estado.',
        'Abrí el detalle y revisá el motivo y la fecha.',
        'Cuando corresponda, registrá una tarea o acción de prevención y actualizá su avance.',
      ),
      task(
        'Revisar la configuración',
        'Para alertas de lluvia, abrí el campo y desplegá Más información del campo.',
        'Consultá sus umbrales y acciones de prevención. Las opciones de edición dependen del rol y plan.',
        'Usá las acciones de estado que muestre cada aviso; borrar otro registro no es una forma de resolver una alerta.',
      ),
    ],
  ),
  auditoria: guide(
    'auditoria',
    'Auditoría',
    'Consultá quién hizo un cambio y cuándo se registró.',
    [
      task(
        'Buscar un cambio',
        'Usá los filtros disponibles, como usuario o fecha.',
        'Revisá acción, entidad y detalle de los cambios.',
        'Usá Exportar CSV si necesitás consultar el historial en un archivo.',
      ),
      task(
        'Corregir el dato que originó el cambio',
        'Identificá en qué sección está el registro.',
        'Abrí esa sección y usá sus acciones de edición disponibles.',
        'La auditoría es de consulta. No edita ni elimina el registro de origen.',
      ),
    ],
  ),
  roles: guide(
    'roles',
    'Roles y permisos',
    'Entendé qué acceso corresponde a cada función del equipo.',
    [
      task(
        'Consultar roles',
        'Leé las tarjetas de roles y sus permisos.',
        'Compará el acceso con el trabajo que hará la persona.',
        'Para asignar campos o módulos a integrantes, abrí Equipo → Administración del personal.',
      ),
      task(
        'Revisar un acceso faltante',
        'Comprobá el establecimiento y la persona.',
        'El propietario puede revisar sus accesos en Equipo.',
        'Esta pantalla describe los roles; no crea ni elimina roles personalizados.',
      ),
    ],
  ),
  permisos: guide(
    'permisos',
    'Permisos temporales',
    'Dale acceso a un recurso durante un plazo definido.',
    [
      task(
        'Crear un permiso temporal',
        'Elegí la persona y el recurso al que tendrá acceso.',
        'Definí el plazo y completá el motivo cuando corresponda.',
        'Revisá el alcance y confirmá la asignación.',
      ),
      task(
        'Revocar un permiso',
        'Buscá el permiso en la lista y comprobá el destinatario y recurso.',
        'Usá Revocar permiso para terminar ese acceso.',
        'Revisá el resultado. Quitar este permiso no elimina otros accesos que la persona ya tuviera.',
      ),
    ],
  ),
  perfil: guide(
    'perfil',
    'Mi perfil',
    'Actualizá tus datos personales y el acceso a tu cuenta.',
    [
      task(
        'Editar datos y foto',
        'Revisá la información de tu perfil y abrí la edición disponible.',
        'Modificá los datos. Si cambiás la foto, ajustá su encuadre antes de confirmar.',
        'Guardá o usá Cancelar para salir sin aplicar el cambio.',
      ),
      task(
        'Cambiar la contraseña',
        'Abrí el cambio de contraseña.',
        'Completá la contraseña actual y la nueva. Repetí la nueva para confirmarla.',
        'Guardá. Los permisos del establecimiento se administran en Equipo, no desde el perfil.',
      ),
    ],
  ),
  novedades: guide(
    'novedades',
    'Novedades',
    'Enterate de las mejoras sin tener que aprender todo de nuevo.',
    [
      task(
        'Consultar una mejora',
        'Elegí una publicación reciente.',
        'Leé qué cambia y a qué sección corresponde.',
        'Abrí esa sección y consultá su guía para probar la función.',
      ),
      task(
        'Volver a encontrar la ayuda',
        'Podés volver a Novedades desde el menú.',
        'La guía de cada sección se abre desde la franja de ayuda que está arriba de su contenido.',
        'Leer una publicación no cambia tus registros.',
      ),
    ],
  ),
};

// Las herramientas usan los datos de ejemplo como explicación; nunca guardan registros reales.
for (const [id, title, inputs] of [
  [
    'aplicaciones',
    'Aplicaciones',
    'superficie, dosis de producto y volumen de agua',
  ],
  [
    'siembra',
    'Siembra',
    'superficie, densidad deseada, poder germinativo y peso de mil semillas si lo conocés',
  ],
  ['fertilizacion', 'Fertilización', 'superficie, fertilizante y dosis'],
  [
    'maquinaria',
    'Maquinaria',
    'superficie, consumo estimado y precio del combustible',
  ],
  ['ganaderia', 'Ganadería', 'superficie y cantidad de animales'],
  [
    'economicos',
    'Economía',
    'superficie, rendimiento, precio y costo por hectárea',
  ],
] as const) {
  sectionGuides[`calculo-${id}`] = guide(
    `calculo-${id}`,
    `Calculadora de ${title.toLowerCase()}`,
    'Probá una estimación y revisá las unidades antes de usar el resultado.',
    [
      task(
        'Completar y calcular',
        `Ingresá ${inputs}. Si la herramienta ofrece elegir un campo o lote, podés usar su superficie.`,
        'Comprobá las unidades y corregí los valores que necesites.',
        'Consultá el resultado y guardá el cálculo si tu cuenta tiene esa opción.',
      ),
      task(
        'Usar el resultado',
        'Para comparar otra alternativa, cambiá los datos de entrada.',
        'El resultado es una estimación. No crea una siembra, una aplicación ni un gasto.',
        'Registrá la actividad real en su sección cuando corresponda.',
      ),
    ],
  );
}
sectionGuides['calculo-historial'] = guide(
  'calculo-historial',
  'Historial de cálculos',
  'Volvé a consultar las estimaciones que guardaste.',
  [
    task(
      'Consultar un cálculo guardado',
      'Buscá el cálculo por las opciones de la lista.',
      'Abrí su detalle para revisar los datos usados y el resultado.',
      'Para otra estimación, volvé a la calculadora correspondiente. Un cálculo guardado no reemplaza un registro productivo.',
    ),
    task(
      'Administrar el historial',
      'Usá únicamente las acciones disponibles junto al cálculo.',
      'Si no figura una edición o eliminación, la vista permite consultarlo y repetir el cálculo desde su herramienta.',
      'Si la cuenta pide habilitar una función del plan, revisá ese mensaje antes de seguir.',
    ),
  ],
);

sectionGuides.empresas = guide(
  'empresas',
  'Mis empresas',
  'Elegí qué empresa querés consultar y luego el establecimiento.',
  [
    task(
      'Entrar a una empresa',
      'Elegí una empresa de la lista.',
      'Desde su panel abrí un establecimiento o un resumen consolidado.',
      'Comprobá siempre el nombre seleccionado antes de cargar información.',
    ),
    task(
      'Administrar el alcance',
      'Los accesos dependen de los establecimientos autorizados para tu cuenta.',
      'Para crear o cambiar registros operativos, entrá al establecimiento correspondiente.',
      'Si una empresa no aparece, revisá tu cuenta y consultá al administrador que gestiona ese acceso.',
    ),
  ],
);
sectionGuides['empresa-dashboard'] = guide(
  'empresa-dashboard',
  'Panel de empresa',
  'Elegí si vas a trabajar en un establecimiento o consultar el conjunto.',
  [
    task(
      'Empezar en un establecimiento',
      'Elegí dónde trabajar desde las tarjetas de establecimientos.',
      'Al entrar, comprobá su nombre en el selector superior.',
      'Cargá campos, tareas o producción en la sección correspondiente de ese establecimiento.',
    ),
    task(
      'Configurar y consultar la empresa',
      'Usá la opción de crear establecimiento cuando esté habilitada para tu cuenta.',
      'Completá los datos del formulario y revisá el resultado.',
      'Para comparar establecimientos, usá Finanzas, Producción, Rentabilidad o Reportes del panel de empresa.',
    ),
  ],
);
for (const [id, title, description] of [
  [
    'miembros',
    'Equipo consolidado',
    'personas y establecimientos a los que pertenecen',
  ],
  [
    'actividades',
    'Actividades consolidadas',
    'trabajos, responsables y estados',
  ],
  [
    'maquinarias',
    'Maquinarias de la empresa',
    'equipos y establecimiento de origen',
  ],
  [
    'ganaderia',
    'Ganadería consolidada',
    'animales y establecimiento de origen',
  ],
  ['finanzas', 'Finanzas consolidadas', 'ingresos, egresos y saldo'],
  [
    'rentabilidad',
    'Rentabilidad de la empresa',
    'costos, ingresos y comparaciones',
  ],
  [
    'produccion',
    'Producción consolidada',
    'kilos, litros, huevos y demás resultados',
  ],
  [
    'reportes',
    'Reportes consolidados',
    'indicadores del período y comparaciones entre establecimientos',
  ],
  [
    'auditoria',
    'Auditoría empresarial',
    'usuario, acción y establecimiento de cada cambio',
  ],
  [
    'exportaciones',
    'Exportaciones empresariales',
    'tipo de informe, alcance y formato de descarga',
  ],
] as const) {
  sectionGuides[`empresa-${id}`] = guide(
    `empresa-${id}`,
    title,
    `Consultá ${description} dentro de tus accesos autorizados.`,
    [
      task(
        id === 'exportaciones'
          ? 'Preparar una descarga'
          : 'Consultar la información',
        'Comprobá la empresa y los establecimientos incluidos.',
        'Ajustá los filtros de período y alcance que ofrezca la pantalla.',
        id === 'exportaciones'
          ? 'Elegí el tipo de informe y descargalo. Revisá que el archivo corresponda al alcance elegido.'
          : `Revisá ${description}. Las unidades y el período deben coincidir al comparar.`,
      ),
      task(
        'Agregar o corregir los datos',
        'Entrá al establecimiento de origen desde el panel de empresa.',
        'Abrí la sección correspondiente y usá sus acciones disponibles para crear, corregir o quitar registros.',
        'Volvé a esta vista y revisá los filtros. Una vista consolidada no crea ni elimina esos registros por separado.',
      ),
    ],
  );
}
sectionGuides['empresa-estado'] = guide(
  'empresa-estado',
  'Estado de la empresa',
  'Identificá el estado de tu acceso y el próximo paso.',
  [
    task(
      'Continuar según el estado',
      'Leé si la cuenta está pendiente, activa, suspendida o vencida.',
      'Si está activa, usá Configurar establecimientos cuando aparezca.',
      'Si necesita activación o renovación, usá el contacto de la pantalla. Esta vista no permite borrar ni crear registros del campo.',
    ),
  ],
);
sectionGuides['demo-empresa'] = guide(
  'demo-empresa',
  'Recorrido de empresa',
  'Explorá el ejemplo antes de cargar tus propios establecimientos.',
  [
    task(
      'Recorrer el ejemplo',
      'Seguí los accesos del recorrido de demostración.',
      'Revisá cómo se separan empresa y establecimientos.',
      'Consultá las guías de cada pantalla. Los datos de ejemplo sirven para entender el recorrido, no representan tu producción.',
    ),
  ],
);
sectionGuides.admin = guide(
  'admin',
  'Administración de cuentas',
  'Revisá siempre a qué cuenta se aplica cada acción.',
  [
    task(
      'Consultar y administrar una cuenta',
      'Buscá al usuario en Cuentas registradas.',
      'Revisá su identidad y estado antes de cambiar las opciones disponibles de plan o acceso.',
      'Confirmá solo el cambio que necesitás y comprobá el resultado en su fila.',
    ),
    task(
      'Beneficios y datos de ejemplo',
      'Revisá el usuario y el alcance antes de otorgar o revocar un beneficio.',
      'La carga de datos de ejemplo modifica la cuenta seleccionada: leé la confirmación.',
      'Para administrar empresas o consultas comerciales, abrí sus apartados específicos.',
    ),
  ],
);
sectionGuides['admin-empresas'] = guide(
  'admin-empresas',
  'Administración de empresas',
  'Gestioná la cuenta empresarial y sus establecimientos vinculados.',
  [
    task(
      'Crear o actualizar una empresa',
      'Abrí el formulario de empresa y completá los datos solicitados.',
      'Revisá estado comercial, vigencia y condiciones antes de guardar.',
      'Comprobá los establecimientos que tiene vinculados.',
    ),
    task(
      'Vincular o desvincular establecimientos',
      'Elegí la empresa y revisá su alcance.',
      'Usá la vinculación o creación disponible para incorporar un establecimiento.',
      'Desvincular establecimiento cambia su relación con la empresa. Leé el aviso; no lo confundas con eliminar sus campos o producción.',
    ),
  ],
);
sectionGuides['admin-digital'] = guide(
  'admin-digital',
  'Consultas de AgroManager Digital',
  'Seguí el contacto comercial sin mezclarlo con los datos del campo.',
  [
    task(
      'Revisar y actualizar una consulta',
      'Buscá por nombre, establecimiento, correo o teléfono.',
      'Abrí la consulta para revisar sus datos y el estado.',
      'Cargá notas, condiciones o seguimiento en los campos disponibles y guardá.',
    ),
    task(
      'Cerrar o exportar',
      'Usá Cerrar consulta cuando corresponda y revisá el estado resultante.',
      'Para descargar la lista, aplicá los filtros y usá Exportar CSV.',
      'Cerrar una consulta comercial no elimina registros productivos ni cierra la sesión del cliente.',
    ),
  ],
);

for (const key of ['campos','campo','lote','cultivos','siembras','insumos','ganado','tareas','maquinarias','finanzas','campanias','frutihorticultura','tambo','avicola','yerba','clima','calculo-historial']) {
  const current = sectionGuides[key];
  sectionGuides[key] = { ...current, tasks: [...current.tasks, task('Encontrar un registro', 'Usá el buscador que está sobre la lista. Escribí el nombre, número u otro dato indicado en el casillero. Podés combinar palabras, sin importar mayúsculas o tildes.', 'Combiná la búsqueda con los filtros de campo, estado o tipo que ofrezca esa sección. El contador muestra cuántos registros coinciden.', 'Para volver a ver la lista, usá Limpiar búsqueda. Si no aparece lo que buscás, revisá también los demás filtros y el establecimiento seleccionado.')] };
}

export function getSectionGuide(pathname: string): SectionGuide | undefined {
  const parts = pathname.split('/').filter(Boolean);
  let key: string | undefined;
  if (parts[0] === 'org' && parts[2]) {
    const section = parts[2];
    if (section === 'campos')
      key = parts[3] ? (parts[4] === 'lotes' ? 'lote' : 'campo') : 'campos';
    else if (section === 'maquinarias')
      key = parts[3] ? 'maquinaria' : 'maquinarias';
    else if (section === 'calculos')
      key = parts[3] ? `calculo-${parts[3]}` : 'calculos';
    else if (section === 'miembros')
      key =
        (
          {
            invitar: 'invitar',
            administracion: 'personal',
            'asignar-trabajo': 'asignar',
            trabajos: 'seguimiento',
          } as Record<string, string>
        )[parts[3]] ?? 'miembros';
    else key = section === 'permisos-temporales' ? 'permisos' : section;
  } else if (parts[0] === 'empresas')
    key = parts[1] ? `empresa-${parts[2] || 'dashboard'}` : 'empresas';
  else if (parts[0] === 'empresa' && parts[1] === 'estado')
    key = 'empresa-estado';
  else if (parts[0] === 'demo' && parts[1] === 'empresa') key = 'demo-empresa';
  else if (parts[0] === 'admin') key = parts[1] ? `admin-${parts[1]}` : 'admin';
  else if (parts.length === 1) key = parts[0];
  return key ? sectionGuides[key] : undefined;
}
