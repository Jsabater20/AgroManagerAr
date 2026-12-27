export interface MobileDestination {
  to: string;
  label: string;
  icon: 'home' | 'campos' | 'tareas';
}

export function mobileDestinations(orgId: number, isOwner: boolean, modules: readonly string[]): MobileDestination[] {
  if (!Number.isSafeInteger(orgId) || orgId <= 0) return [];
  const enabled = new Set(modules);
  const destinations = [
    { section: 'dashboard', label: 'Inicio', icon: 'home' as const, module: 'Dashboard' },
    { section: 'campos', label: 'Campos', icon: 'campos' as const, module: 'Campos' },
    { section: 'tareas', label: 'Tareas', icon: 'tareas' as const, module: 'Tareas' },
  ];
  return destinations.filter((item) => isOwner || enabled.has(item.module)).map((item) => ({
    to: `/org/${orgId}/${item.section}`, label: item.label, icon: item.icon,
  }));
}
