export interface SectionGuide {
  title: string;
  purpose: string;
  steps: readonly [readonly [string, string], readonly [string, string], readonly [string, string]];
  tip: string;
}

const guides: Record<string, SectionGuide> = {
  dashboard: {
    title: 'Inicio', purpose: 'Tu punto de partida para organizar el trabajo de hoy.',
    steps: [['Empezá por tus campos', 'En Campos y lotes, registrá el establecimiento y los sectores donde trabajás.'], ['Organizá lo que sigue', 'Cargá una tarea con fecha. Después sumá los registros de tu actividad.'], ['Revisá lo importante', 'Acá vas a encontrar pendientes, alertas y un resumen. Abrí los análisis cuando los necesites.']],
    tip: 'No hace falta completar todo hoy. Empezá por un campo y una tarea.',
  },
  campos: {
    title: 'Campos y lotes', purpose: 'Registrá dónde trabajás y organizá cada establecimiento por sectores.',
    steps: [['Creá un campo', 'Elegí Nuevo campo y completá el nombre, la superficie y las actividades.'], ['Ubicalo', 'Seleccioná la provincia y localidad. Podés importar un KML/KMZ de Google Earth, dibujar el contorno o ingresar coordenadas.'], ['Agregá los lotes', 'Abrí el campo y elegí Agregar lote. Un lote es un sector del campo con nombre y superficie propios.']],
    tip: 'Desde el detalle de un campo podés abrir su ubicación en Google Earth o descargar un archivo KML.',
  },
  campo: {
    title: 'Detalle del campo', purpose: 'Consultá los lotes y la ubicación de este establecimiento.',
    steps: [['Revisá los datos', 'Comprobá el nombre y las hectáreas. Usá Editar para corregirlos.'], ['Ubicá el campo', 'En Ubicación y Google Earth podés ver la ubicación o el contorno guardado y descargarlo como KML.'], ['Organizá los lotes', 'Usá Agregar lote para dividir el campo en sectores. El equipo y la prevención están en Más información.']],
    tip: 'Los contornos importados o dibujados quedan guardados como referencia. La superficie calculada es aproximada.',
  },
  lote: {
    title: 'Detalle del lote', purpose: 'Seguí la actividad de un sector específico de tu campo.',
    steps: [['Identificá el sector', 'Revisá el campo al que pertenece, el nombre del lote y su superficie.'], ['Consultá los registros', 'Revisá las siembras y la información disponible para este lote.'], ['Seguí el trabajo', 'Volvé a Campos o Siembras para registrar la próxima actividad.']],
    tip: 'Los lotes te permiten separar el seguimiento de distintos sectores del mismo campo.',
  },
  cultivos: {
    title: 'Tipos de cultivo', purpose: 'Prepará la lista de cultivos que vas a usar al registrar siembras.',
    steps: [['Agregá un cultivo', 'Registrá el nombre, por ejemplo soja, maíz o trigo.'], ['Completá lo necesario', 'Agregá una descripción si te ayuda a reconocerlo.'], ['Usalo en una siembra', 'Desde Siembras, elegí este cultivo y el lote donde lo sembraste.']],
    tip: 'Acá definís qué cultivás. En Siembras registrás dónde y cuándo lo sembraste.',
  },
  siembras: {
    title: 'Siembras y cosechas', purpose: 'Seguí cada cultivo desde la siembra hasta la cosecha.',
    steps: [['Prepará campo y cultivo', 'Necesitás un lote creado en Campos y un tipo de cultivo registrado.'], ['Registrá la siembra', 'Elegí el lote, el cultivo y la fecha. Completá los demás datos disponibles.'], ['Sumá el seguimiento', 'En la siembra podés registrar las aplicaciones de insumos y la cosecha.']],
    tip: 'Una siembra corresponde a un cultivo en un lote y una fecha determinados.',
  },
  insumos: {
    title: 'Insumos', purpose: 'Llevá el registro de los productos que usás en el campo.',
    steps: [['Agregá un producto', 'Registrá su nombre, tipo y unidad de medida.'], ['Revisá las cantidades', 'Completá las existencias y los datos disponibles del insumo.'], ['Registrá su uso', 'Vinculá las aplicaciones con las siembras correspondientes.']],
    tip: 'Usá siempre la misma unidad para que las cantidades se puedan comparar.',
  },
  ganado: {
    title: 'Ganadería', purpose: 'Organizá el rodeo y seguí sus registros productivos.',
    steps: [['Registrá el rodeo', 'Cargá animales o lotes ganaderos según cómo organizás tu producción.'], ['Completá los datos', 'Indicá la identificación, categoría y demás datos disponibles.'], ['Actualizá el seguimiento', 'Sumá pesos y los registros sanitarios o reproductivos que correspondan.']],
    tip: 'Empezá por los datos que ya tenés. Podés completar el seguimiento después.',
  },
  tareas: {
    title: 'Tareas', purpose: 'Anotá qué hay que hacer, para cuándo y cómo avanza.',
    steps: [['Creá una tarea', 'Elegí Nueva tarea y escribí un título concreto, como Revisar el alambrado.'], ['Definí cuándo y dónde', 'Indicá la fecha, la prioridad y el campo cuando corresponda.'], ['Actualizá el estado', 'Pasala a En curso al empezar y a Completada cuando termines.']],
    tip: 'Para asignar trabajos a otras personas, el propietario puede usar la sección Equipo.',
  },
  maquinarias: {
    title: 'Maquinarias', purpose: 'Organizá tus equipos y su mantenimiento.',
    steps: [['Registrá la máquina', 'Agregá un equipo con un nombre que puedas reconocer.'], ['Completá su ficha', 'Indicá la información técnica y los datos disponibles.'], ['Seguí el mantenimiento', 'Abrí el detalle para consultar y actualizar los registros del equipo.']],
    tip: 'Un nombre como Tractor John Deere 5075 ayuda a distinguir equipos similares.',
  },
  finanzas: {
    title: 'Ingresos y gastos', purpose: 'Registrá el dinero que entra y sale de tu actividad.',
    steps: [['Elegí el movimiento', 'Indicá si se trata de un ingreso o un egreso.'], ['Cargá el importe', 'Completá el monto, la fecha, la categoría y un concepto fácil de reconocer.'], ['Revisá el balance', 'Filtrá por período para comparar ingresos, gastos y saldo.']],
    tip: 'Un egreso es un gasto o salida de dinero. El saldo es la diferencia entre ingresos y egresos.',
  },
  campanias: {
    title: 'Campañas', purpose: 'Agrupá las siembras de una misma temporada agrícola.',
    steps: [['Creá una campaña', 'Dale un nombre, por ejemplo Campaña 2026/2027.'], ['Asociá las siembras', 'Al registrar una siembra, elegí la campaña correspondiente.'], ['Compará resultados', 'Consultá el seguimiento de las siembras de esa temporada.']],
    tip: 'La campaña sirve para agrupar una temporada; no reemplaza al campo ni al lote.',
  },
  rentabilidad: {
    title: 'Rentabilidad', purpose: 'Entendé la relación entre los costos y los resultados de tu producción.',
    steps: [['Cargá tus registros', 'Mantené actualizados los movimientos y datos productivos.'], ['Elegí qué analizar', 'Usá los filtros disponibles para acotar la información.'], ['Compará el resultado', 'Revisá costos, ingresos y márgenes antes de tomar una decisión.']],
    tip: 'Los resultados dependen de los registros cargados. Revisá que el período y los costos estén completos.',
  },
  produccion: {
    title: 'Resumen de producción', purpose: 'Reuní los resultados de las actividades del establecimiento.',
    steps: [['Definí la actividad', 'Configurá el perfil productivo del establecimiento desde Inicio.'], ['Registrá la producción', 'Cargá las novedades desde el módulo de cada actividad.'], ['Revisá el conjunto', 'Consultá los indicadores y entrá a cada sección para ver el detalle.']],
    tip: 'Este panel resume los datos. Los nuevos registros se cargan en la sección de cada actividad.',
  },
  reportes: {
    title: 'Reportes', purpose: 'Consultá y compartí la información de tu establecimiento.',
    steps: [['Elegí el informe', 'Buscá el tipo de información que necesitás consultar.'], ['Ajustá el período', 'Aplicá los filtros disponibles para ver los registros que te interesan.'], ['Revisá o exportá', 'Consultá el resultado y usá las opciones de descarga habilitadas para tu cuenta.']],
    tip: 'Si faltan datos en un informe, revisá primero los registros de la sección de origen.',
  },
  clima: {
    title: 'Clima y lluvias', purpose: 'Consultá el pronóstico y registrá las lluvias medidas en tu campo.',
    steps: [['Elegí un campo', 'Seleccioná el establecimiento que querés consultar. Necesita una ubicación guardada.'], ['Revisá el pronóstico', 'Consultá las condiciones y las alertas disponibles.'], ['Anotá la lluvia real', 'Usá el registro de lluvias para guardar fecha y milímetros medidos.']],
    tip: 'El pronóstico es una estimación. Las lluvias medidas son tus propios registros del campo.',
  },
  calculos: {
    title: 'Calculadoras', purpose: 'Estimá cantidades y costos sin hacer las cuentas a mano.',
    steps: [['Elegí qué calcular', 'Abrí la herramienta de siembra, fertilización, maquinaria u otra categoría.'], ['Ingresá los datos', 'Completá las cantidades prestando atención a las unidades indicadas.'], ['Revisá el resultado', 'Comprobá los datos antes de usar la estimación. Guardala si tu cuenta tiene esa opción.']],
    tip: 'Una estimación ayuda a planificar. Para decisiones técnicas, revisá los datos con tu asesor.',
  },
  miembros: {
    title: 'Equipo', purpose: 'Invitá personas, definí sus accesos y organizá los trabajos.',
    steps: [['Invitá a la persona', 'Ingresá su correo desde Invitar persona y esperá a que acepte.'], ['Configurá sus accesos', 'Elegí qué secciones y recursos puede consultar o modificar.'], ['Asigná el trabajo', 'Indicá qué debe hacer, dónde y para cuándo. Revisá el avance en Seguimiento.']],
    tip: 'Invitar a una persona y asignarle un trabajo son pasos diferentes. Revisá siempre sus permisos.',
  },
  frutihorticultura: {
    title: 'Frutihorticultura', purpose: 'Organizá los ciclos de producción de frutas y hortalizas.',
    steps: [['Creá un ciclo', 'Elegí el campo y registrá el cultivo que vas a producir.'], ['Completá el seguimiento', 'Indicá las fechas y demás datos del ciclo.'], ['Registrá la cosecha', 'Sumá las cantidades cosechadas para seguir los resultados.']],
    tip: 'Separá los ciclos para poder comparar distintos cultivos y temporadas.',
  },
  yerba: {
    title: 'Yerba mate', purpose: 'Seguí los cuadros yerbateros y sus cosechas.',
    steps: [['Creá un cuadro', 'Elegí Nuevo cuadro y seleccioná el campo donde se encuentra.'], ['Identificá la plantación', 'Completá nombre, superficie y edad cuando los conozcas.'], ['Sumá las cosechas', 'Registrá fecha y kilos de hoja verde, y producción canchada si corresponde.']],
    tip: 'Un cuadro yerbatero identifica una plantación dentro de un campo.',
  },
  tambo: {
    title: 'Tambo y lácteos', purpose: 'Llevá el seguimiento de la producción de leche.',
    steps: [['Elegí el establecimiento', 'Identificá el tambo que vas a registrar.'], ['Cargá la producción', 'Completá la fecha y las cantidades en las unidades indicadas.'], ['Consultá el historial', 'Revisá la evolución y los registros anteriores.']],
    tip: 'Cargar los datos de forma regular facilita comparar la producción.',
  },
  avicola: {
    title: 'Avícola', purpose: 'Organizá los lotes de aves y sus registros de producción.',
    steps: [['Creá un lote de aves', 'Identificá el grupo que vas a seguir.'], ['Registrá los movimientos', 'Completá las cantidades y fechas que solicita el formulario.'], ['Seguí los resultados', 'Actualizá el lote y consultá su evolución.']],
    tip: 'Los lotes de aves agrupan animales; son distintos de los lotes de terreno de la sección Campos.',
  },
  atencion: {
    title: 'Qué necesita atención', purpose: 'Encontrá los pendientes que conviene revisar primero.',
    steps: [['Revisá los pendientes', 'Consultá los avisos y sus prioridades.'], ['Abrí el detalle', 'Entrá al registro relacionado para entender qué ocurre.'], ['Actuá y actualizá', 'Registrá el trabajo o cambio de estado en la sección correspondiente.']],
    tip: 'Priorizá los vencimientos y avisos urgentes antes de revisar los análisis.',
  },
  alertas: {
    title: 'Alertas', purpose: 'Revisá los avisos que pueden afectar a tus campos.',
    steps: [['Filtrá los avisos', 'Elegí el campo o estado que querés revisar.'], ['Leé el detalle', 'Comprobá el motivo y los datos de la alerta.'], ['Organizá una acción', 'Cuando corresponda, creá una tarea de revisión y hacé su seguimiento.']],
    tip: 'Una alerta ayuda a priorizar una revisión. Comprobá las condiciones reales del campo.',
  },
  perfil: {
    title: 'Mi perfil', purpose: 'Mantené actualizados tus datos y el acceso a tu cuenta.',
    steps: [['Revisá tus datos', 'Comprobá el nombre y la información de contacto.'], ['Editá lo necesario', 'Actualizá los campos disponibles y guardá los cambios.'], ['Protegé tu acceso', 'Usá la opción de cambio de contraseña cuando la necesites.']],
    tip: 'Los accesos al establecimiento se administran desde Equipo.',
  },
  novedades: {
    title: 'Novedades', purpose: 'Conocé los cambios y mejoras disponibles en AgroManager.',
    steps: [['Revisá lo reciente', 'Consultá las publicaciones más nuevas.'], ['Leé lo que te interesa', 'Abrí la información de la mejora.'], ['Probala en su sección', 'Volvé al menú para usar la función correspondiente.']],
    tip: 'Podés volver a consultar las novedades cuando lo necesites.',
  },
  empresas: {
    title: 'Gestión de empresas', purpose: 'Consultá la información de tus establecimientos desde una misma cuenta.',
    steps: [['Elegí la empresa', 'Seleccioná la empresa y el establecimiento que querés consultar.'], ['Abrí la sección', 'Elegí operación, equipo, finanzas o el informe que necesitás.'], ['Revisá el alcance', 'Antes de cargar o comparar datos, comprobá el establecimiento y los filtros seleccionados.']],
    tip: 'Los datos y permisos dependen de la empresa y el establecimiento seleccionados.',
  },
  administracion: {
    title: 'Administración', purpose: 'Gestioná los accesos y la configuración habilitada para tu rol.',
    steps: [['Elegí qué administrar', 'Identificá el usuario, rol o configuración que necesitás revisar.'], ['Revisá el alcance', 'Comprobá los permisos actuales antes de cambiarlos.'], ['Guardá los cambios', 'Confirmá los datos y verificá el resultado.']],
    tip: 'Otorgá a cada persona los accesos que necesita para su trabajo.',
  },
};

export function getSectionGuide(pathname: string): SectionGuide | undefined {
  const segments = pathname.split('/').filter(Boolean);
  if (segments[0] === 'org' && segments[2]) {
    if (segments[2] === 'campos' && segments[3]) return guides[segments[4] === 'lotes' ? 'lote' : 'campo'];
    return guides[segments[2]] ?? guides.administracion;
  }
  if (segments[0] === 'empresas' || segments[0] === 'empresa' || segments[0] === 'demo') return guides.empresas;
  if (segments[0] === 'admin') return guides.administracion;
  return guides[segments[0]];
}
