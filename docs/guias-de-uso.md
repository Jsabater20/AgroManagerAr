# Guías de uso de AgroManager

Cada sección de gestión tiene una franja **Guía de…** sobre su contenido. Se abre al tocar **Abrir guía** y permanece cerrada al entrar en otra sección. No se abre automáticamente después del login.

Dentro se elige una acción, por ejemplo crear un campo, agregar lotes, registrar una cosecha o quitar un movimiento. Solo se muestran las instrucciones del tema seleccionado. Las opciones dependen de cada pantalla: la guía aclara cuando una vista es de consulta o no ofrece edición o eliminación.

En campos, lotes y siembras hay **Ver ejemplo paso a paso**: un esquema interactivo con datos ficticios, avance manual, retroceso y reinicio. No usa sonido, no se reproduce automáticamente y no crea registros. El glosario explica los términos usados en las secciones donde hace falta.

## Cobertura

- Inicio; campos y lotes, incluidas sus fichas; tipos de cultivo; siembras y cosechas; insumos.
- Ganadería, tareas, maquinaria y su ficha, finanzas, campañas, producción, rentabilidad, clima, reportes y alertas.
- Cada calculadora y su historial.
- Equipo, invitaciones, administración del personal, asignaciones y seguimiento.
- Frutihorticultura, tambo, avícola y yerba mate.
- Auditoría, roles, permisos temporales, perfil y novedades.
- Paneles empresariales, vistas consolidadas, exportaciones, estado de empresa y recorrido de demostración.
- Administración de cuentas, empresas y consultas comerciales.

La página de inicio pública conserva su contenido. Las guías acompañan las pantallas de trabajo. No cambian permisos, planes, formularios, bases de datos ni las acciones de creación o eliminación existentes.

## Mantener las instrucciones

El catálogo está en `frontend/src/config/guideCatalog.ts`, con resolución de rutas exportada desde `sectionGuides.ts`. Al cambiar un formulario o un botón, actualizar sus instrucciones. Evitar sugerir acciones que la pantalla no tiene. Las rutas sin guía conocida no reciben una explicación genérica de otra sección.

`SectionGuide.tsx` presenta los temas y `GuideExample.tsx` muestra los ejemplos ilustrativos. El layout de gestión los integra y la pantalla independiente de estado empresarial también incluye su guía.

Validación: `npm.cmd run test:ux` comprueba la cobertura de las rutas de gestión declaradas en App, además de las pruebas existentes. Usar `npm.cmd run build` y revisar desde celular y escritorio la apertura, selección de temas y ejemplos.
