# Importación operativa — etapa 4

## Flujos incorporados

- Tareas rurales: botón «Importar tareas rurales» en Tareas, pestaña Tareas rurales del owner. Cada archivo se vincula a un campo existente seleccionado por nombre.
- Mantenimientos: botón «Importar mantenimientos» dentro del detalle de una maquinaria.
- Gastos: botón «Importar gastos de maquinaria» dentro del detalle de una maquinaria.

Los tres asistentes leen Excel .xlsx o CSV, reconocen encabezados por nombre, permiten cambiar las correspondencias, muestran las primeras 30 filas y validan todas las filas antes de habilitar la confirmación. Máximo por archivo: 500 filas y 10 MB. El archivo no modifica ni elimina registros existentes.

## Columnas

### Tareas

Obligatorias: titulo, tipo, fechaProgramada.
Opcionales: descripcion, prioridad, fechaLimite, repetir, observaciones.
El campo se elige en el asistente; no hay que conocer su ID.
Tipos: SIEMBRA, COSECHA, FUMIGACION, FERTILIZACION, RIEGO, MANTENIMIENTO, VETERINARIA, OTRO.
Prioridades: BAJA, MEDIA, ALTA, URGENTE. Repetición: UNICA, SEMANAL, QUINCENAL, MENSUAL.
Las tareas nuevas quedan pendientes. La repetición conserva el funcionamiento existente al completar la tarea, sin crear copias anticipadas.

### Mantenimientos

Obligatorias: tipo, fecha.
Opcionales: descripcion, horasUso, costo, proximoMantenimiento, observaciones.
Tipos: CAMBIO_ACEITE, REVISION_GENERAL, REPARACION, OTRO.
La importación no reduce las horas de uso de la maquinaria: conserva el mayor valor entre el actual y los importados. Historial y horómetro se guardan en una transacción.

### Gastos de maquinaria

Obligatorias: tipo, fecha, descripcion, monto.
Opcional: observaciones.
Tipos: COMBUSTIBLE, REPARACION, REPUESTO, SERVICIO, SEGURO, OTRO.
Los gastos quedan en la máquina abierta. No generan un segundo movimiento en Finanzas.

Fechas: DD/MM/AAAA, AAAA-MM-DD o celdas de fecha de Excel. Importes sin separador de miles; admiten coma o punto decimal. El monto de gastos admite cero, igual que la carga manual.

## Integridad y permisos

- Tareas duplicadas: mismo campo, título y día programado.
- Mantenimientos duplicados: mismo equipo, tipo, día, descripción y costo.
- Gastos duplicados: mismo equipo, tipo, día, descripción e importe.
- Se detectan repetidos dentro del archivo y contra los registros existentes.
- Una tarea no puede vencer antes de su fecha programada. El próximo mantenimiento no puede ser anterior al mantenimiento registrado.
- Se validan módulo, organización y, para miembros que usen el endpoint de tareas, asignación del campo.
- No se guarda una parte del archivo si alguna validación falla.
- Se mantienen los guards de demo y la auditoría. No se añaden restricciones de plan inexistentes: estos registros no consumen cupos de animales, equipos ni trabajos asignados.

## Orden y alcance

Crear primero campos y maquinarias; importar después tareas e historiales asociados.
No confundir tareas rurales con actividades asignadas a miembros: estas últimas conservan su flujo de asignación y sus cupos.
Reportes, dashboards, alertas, cálculos y auditoría son resultados del sistema, no destinos de carga de planillas.
Usuarios, invitaciones, suscripciones y permisos no se importan por este mecanismo.

El asistente común de navegación, las plantillas descargables y la revisión integral de todos los módulos corresponden a las etapas 5, 6 y 7, respectivamente.

## Validación

Pruebas de importación en tareas-import.spec.ts y maquinarias-import.spec.ts cubren duplicados, relaciones, fechas, permisos y horómetro.
