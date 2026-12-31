# Extensión de la promoción de registro — enero de 2027

Se amplía el plazo para registrarse hasta el 31 de enero de 2027 inclusive, en horario de Argentina. El cierre técnico exclusivo es `2027-02-01T03:00:00.000Z`.

- Cada usuario elegible sigue recibiendo tres meses calendario de Pro, no cuatro.
- Los beneficios otorgados, sus vencimientos, los pagos y las suscripciones no se modifican.
- Se conserva el código de campaña para no duplicar asignaciones. Las empresas siguen excluidas.
- La fecha que muestran el banner público y el panel se obtiene del cierre real guardado en la campaña.

## Despliegue

Desplegar backend y frontend y aplicar la migración `20261231000000_extend_launch_promotion_january` mediante el recorrido habitual de Prisma del proyecto. Cambiar solo la constante del backend no actualiza una campaña ya existente.

La migración modifica únicamente la campaña de lanzamiento con el cierre original del 1 de enero de 2027 a las 03:00 UTC. No acorta plazos personalizados ni crea campañas o beneficios. Si la campaña estaba activa, permanece activa; un borrador o una pausa no se activa automáticamente.

Si el proceso automático ya la había finalizado antes de desplegar, queda pausada y con el nuevo plazo. El superadmin debe pulsar Activar en el panel para reabrirla; la migración no concede beneficios automáticamente.

Las pruebas locales verifican los límites de enero, la duración de tres meses, la exclusión de empresas y que repetir una asignación no duplique ni extienda beneficios. No se ejecutan cambios contra la base de producción durante el desarrollo.
