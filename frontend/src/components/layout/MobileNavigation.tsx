import { ClipboardList, House, MapPin, Menu } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, useParams } from 'react-router-dom';
import { organizacionesApi } from '../../api/organizaciones.api';
import { mobileDestinations } from '../../config/mobileNavigation';
import { useAuthStore } from '../../store/auth.store';

const icons = { home: House, campos: MapPin, tareas: ClipboardList };

export default function MobileNavigation({ onMenu, menuOpen }: { onMenu: () => void; menuOpen: boolean }) {
  const { orgId } = useParams<{ orgId: string }>();
  const organizationId = Number(orgId);
  const usuario = useAuthStore((state) => state.usuario);
  const isOwner = usuario?.organizaciones?.some((org) => org.id === organizationId && org.propietarioId === usuario.id) ?? false;
  const member = useQuery({
    queryKey: ['miembro-actual', organizationId],
    queryFn: () => organizacionesApi.obtenerMiembroActual(organizationId),
    enabled: organizationId > 0 && !!usuario && !isOwner,
    retry: false,
  });
  if (!Number.isSafeInteger(organizationId) || organizationId <= 0) return null;
  const destinations = mobileDestinations(organizationId, isOwner, (member.data?.modulos ?? []).filter((item) => item.activo).map((item) => item.moduloNombre));

  return (
    <nav aria-label="Accesos rápidos" className="mobile-bottom-nav" style={{ gridTemplateColumns: `repeat(${destinations.length + 1}, minmax(0, 1fr))` }}>
      {destinations.map(({ to, label, icon }) => {
        const Icon = icons[icon];
        return <NavLink key={to} to={to} end={icon === 'home'} className={({ isActive }) => `mobile-nav-item ${isActive ? 'is-active' : ''}`}><Icon size={21} aria-hidden="true" /><span>{label}</span></NavLink>;
      })}
      <button type="button" onClick={onMenu} aria-expanded={menuOpen} aria-controls="app-navigation" className={`mobile-nav-item ${menuOpen ? 'is-active' : ''}`}><Menu size={21} aria-hidden="true" /><span>Menú</span></button>
    </nav>
  );
}
