import { NavLink, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Sprout,
  Map,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  X,
  Leaf,
  Apple,
  Milk,
  Bird,
  ChartNoAxesCombined,
  PawPrint,
  ClipboardList,
  FileBarChart2,
  DollarSign,
  CalendarRange,
  TrendingUp,
  CloudSun,
  Wrench,
  Settings,
  Users,
  Building2,
  Shield,
  ChevronDown,
  Calculator,
  BellRing,
  Sparkles,
  FileSpreadsheet,
  Search,
  Moon,
  Sun,
} from 'lucide-react';
import type { ElementType } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { organizacionesApi } from '../../api/organizaciones.api';
import { empresasApi } from '../../api/empresas.api';
import { ProfileAvatar } from '../profile/ProfileAvatar';
import { useAuthStore } from '../../store/auth.store';
import { useThemeStore } from '../../store/theme.store';

interface NavItem {
  to: (orgId: string) => string;
  label: string;
  icon: ElementType;
  modulo: string | null;
  soloOwner?: boolean;
}

const navItems: NavItem[] = [
  { to: (id) => `/org/${id}/importaciones`, label: 'Importar mis planillas', icon: FileSpreadsheet, modulo: null },
  { to: (id) => `/org/${id}/dashboard`, label: 'Inicio', icon: LayoutDashboard, modulo: 'Dashboard' },
  { to: (id) => `/org/${id}/atencion`, label: 'Qué necesita atención', icon: BellRing, modulo: 'Dashboard', soloOwner: true },
  { to: (id) => `/org/${id}/campos`, label: 'Campos y lotes', icon: Map, modulo: 'Campos' },
  { to: (id) => `/org/${id}/cultivos`, label: 'Tipos de cultivo', icon: Leaf, modulo: 'Cultivos' },
  { to: (id) => `/org/${id}/frutihorticultura`, label: 'Frutihorticultura', icon: Apple, modulo: 'Cultivos' },
  { to: (id) => `/org/${id}/yerba`, label: 'Yerba mate', icon: Leaf, modulo: 'Cultivos' },
  { to: (id) => `/org/${id}/siembras`, label: 'Siembras y cosechas', icon: Sprout, modulo: 'Siembras' },
  { to: (id) => `/org/${id}/insumos`, label: 'Insumos', icon: FlaskConical, modulo: 'Insumos' },
  { to: (id) => `/org/${id}/ganado`, label: 'Ganadería', icon: PawPrint, modulo: 'Ganadería' },
  { to: (id) => `/org/${id}/tambo`, label: 'Tambo y lácteos', icon: Milk, modulo: 'Ganadería' },
  { to: (id) => `/org/${id}/avicola`, label: 'Avícola', icon: Bird, modulo: 'Ganadería' },
  { to: (id) => `/org/${id}/tareas`, label: 'Tareas', icon: ClipboardList, modulo: 'Tareas' },
  { to: (id) => `/org/${id}/maquinarias`, label: 'Maquinarias', icon: Wrench, modulo: 'Maquinarias' },
  { to: (id) => `/org/${id}/finanzas`, label: 'Ingresos y gastos', icon: DollarSign, modulo: 'Finanzas' },
  { to: (id) => `/org/${id}/campanias`, label: 'Campañas', icon: CalendarRange, modulo: null },
  { to: (id) => `/org/${id}/rentabilidad`, label: 'Rentabilidad', icon: TrendingUp, modulo: null },
  { to: (id) => `/org/${id}/produccion`, label: 'Resumen de producción', icon: ChartNoAxesCombined, modulo: null },
  { to: (id) => `/org/${id}/reportes`, label: 'Reportes', icon: FileBarChart2, modulo: 'Reportes' },
  { to: (id) => `/org/${id}/clima`, label: 'Clima y lluvias', icon: CloudSun, modulo: 'Clima' },
  { to: (id) => `/org/${id}/calculos`, label: 'Calculadoras', icon: Calculator, modulo: 'Cálculos' },
];

const navGroups = [
  { id: 'daily', label: 'El día a día', sections: ['campos', 'tareas', 'clima', 'atencion', 'importaciones'] },
  { id: 'production', label: 'Lo que producís', sections: ['cultivos', 'siembras', 'ganado', 'frutihorticultura', 'yerba', 'tambo', 'avicola', 'insumos', 'maquinarias'] },
  { id: 'numbers', label: 'Números y planificación', sections: ['finanzas', 'campanias', 'rentabilidad', 'produccion', 'reportes', 'calculos'] },
];

const normalizeSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const { orgId } = useParams<{ orgId: string }>();
  const { usuario, logout, isPro, isLoading, currentOrg } = useAuthStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { theme, toggle } = useThemeStore();
  const [search, setSearch] = useState('');
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    asideRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); }
      if (event.key !== 'Tab' || !asideRef.current) return;
      const focusable = Array.from(asideRef.current.querySelectorAll<HTMLElement>('a[href], button, input, summary')).filter((element) => element.getClientRects().length > 0 && !element.hasAttribute('disabled'));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', handleKeyDown); previousFocus?.focus(); };
  }, [open, onClose]);

  const currentOrgId = orgId || String(currentOrg()?.id ?? '');
  const currentOrgIdNumber = Number(currentOrgId);
  const hasOrganizationContext = currentOrgIdNumber > 0;
  const isSuperAdmin = !isLoading && usuario?.rolGlobal === 'SUPERADMIN';
  const isOwner = usuario?.organizaciones?.some(
    (organizacion) =>
      organizacion.id === currentOrgIdNumber && organizacion.propietarioId === usuario.id,
  ) ?? false;
  const canManageMembers = isOwner;

  const miembroActualQuery = useQuery({
    queryKey: ['miembro-actual', currentOrgIdNumber],
    queryFn: () => organizacionesApi.obtenerMiembroActual(currentOrgIdNumber),
    enabled: !isLoading && !!usuario && hasOrganizationContext && !canManageMembers,
    retry: false,
  });

  const modulosHabilitados = new Set(
    (miembroActualQuery.data?.modulos ?? [])
      .filter((modulo) => modulo.activo)
      .map((modulo) => modulo.moduloNombre),
  );
  const canManageOwnTeam = canManageMembers || !!miembroActualQuery.data?.puedeGestionarEquipo;
  const visibleNavItems = !hasOrganizationContext
    ? []
    : canManageMembers
    ? navItems
    : navItems.filter((item) => item.label === 'Importar mis planillas' || (item.modulo !== null && !item.soloOwner && modulosHabilitados.has(item.modulo)));
  const empresasQuery = useQuery({
    queryKey: ['empresas-mias'],
    queryFn: empresasApi.listarMias,
    enabled: !isLoading && !!usuario,
    retry: false,
  });

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const memberSubitems = canManageMembers ? [
    { label: 'Resumen del equipo', to: `/org/${currentOrgId}/miembros` },
    { label: '1. Invitar persona', to: `/org/${currentOrgId}/miembros/invitar` },
    { label: '2. Configurar accesos', to: `/org/${currentOrgId}/miembros/administracion` },
    { label: '3. Asignar trabajo', to: `/org/${currentOrgId}/miembros/asignar-trabajo` },
    { label: 'Ver seguimiento', to: `/org/${currentOrgId}/miembros/trabajos` },
  ] : [
    { label: 'Mi equipo', to: `/org/${currentOrgId}/miembros` },
    { label: 'Incorporar integrante', to: `/org/${currentOrgId}/miembros/invitar` },
  ];

  const query = normalizeSearch(search.trim());
  const matches = (item: NavItem) => !query || normalizeSearch(`${item.label} ${item.modulo ?? ''} ${item.to(currentOrgId).split('/').pop()}`).includes(query);
  const renderNavItem = ({ to, label, icon: Icon }: NavItem) => (
    <NavLink key={label} to={to(currentOrgId)} onClick={onClose} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'bg-white/15 text-white ring-1 ring-white/15' : 'text-green-100/80 hover:bg-white/10 hover:text-white'}`}>
      <Icon size={18} className="shrink-0" aria-hidden="true" /><span>{label}</span>
    </NavLink>
  );

  return (
    <aside
      ref={asideRef}
      id="app-navigation"
      aria-label="Menú principal"
      inert={!open}
      className={`fixed top-0 left-0 h-full w-80 max-w-[calc(100vw-1rem)] bg-green-900 text-white flex flex-col z-40 transition-transform duration-300 ease-in-out motion-reduce:transition-none shadow-2xl ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="flex items-center justify-between px-4 border-b border-white/10 min-h-16">
        <div className="flex items-center gap-2.5">
          <div className="bg-green-700 p-1.5 rounded-lg">
            <Sprout size={18} className="text-green-200" />
          </div>
          <div>
            <span className="font-bold text-base tracking-tight">AgroManager</span>
            <span className="text-[10px] text-green-400 block leading-none">AR</span>
          </div>
        </div>

        <button
          onClick={onClose}
          className="text-green-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/10"
          aria-label="Cerrar menú"
        >
          <X size={18} />
        </button>
      </div>

      <nav aria-label="Secciones de AgroManager" className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
        <label className="relative block"><span className="sr-only">Buscar una sección</span><Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-green-200" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar una sección…" className="h-11 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-green-100/60 focus:outline-2 focus:outline-green-300" /></label>
        {empresasQuery.data?.length ? (
          <NavLink
            to="/empresas"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-sm font-medium ${
                isActive ? 'bg-white/15 text-white ring-1 ring-white/10' : 'text-green-300 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Building2 size={18} className="shrink-0" />
            <span>Empresas</span>
          </NavLink>
        ) : null}
        {visibleNavItems.filter((item) => item.label === 'Inicio' && matches(item)).map(renderNavItem)}
        {navGroups.map((group) => {
          const items = group.sections.flatMap((section) => visibleNavItems.filter((item) => item.to(currentOrgId).endsWith(`/${section}`) && matches(item)));
          if (!items.length) return null;
          const active = items.some((item) => pathname === item.to(currentOrgId) || pathname.startsWith(`${item.to(currentOrgId)}/`));
          return <details key={`${group.id}-${pathname}-${query ? 'search' : 'browse'}`} open={Boolean(query) || active || group.id === 'daily'} className="nav-group group border-t border-white/10 pt-2"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 text-xs font-bold uppercase tracking-wider text-green-200 hover:bg-white/5"><span>{group.label}</span><ChevronDown size={15} aria-hidden="true" className="transition-transform group-open:rotate-180" /></summary><div className="space-y-1 pb-1">{items.map(renderNavItem)}</div></details>;
        })}
        {query && !visibleNavItems.some(matches) && <p role="status" className="px-3 py-4 text-sm text-green-100">No encontramos esa sección. Probá con campos, tareas o gastos.</p>}

        {hasOrganizationContext && canManageOwnTeam && (
          <details key={`team-${pathname}`} open={pathname.includes('/miembros') || undefined} className="nav-group group border-t border-white/10 pt-2">
            <summary
              className="flex min-h-11 w-full cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white hover:bg-white/10"
            >
              <span className="flex items-center gap-3">
                <Users size={18} className="text-green-200" />
                <span>Equipo</span>
              </span>
              <ChevronDown
                size={16}
                className="transition-transform group-open:rotate-180"
              />
            </summary>

              <div className="ml-6 mt-1 space-y-1 border-l border-white/10 pl-2">
                {memberSubitems.map((item) => (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `block rounded-lg px-3 py-2 text-sm transition-colors ${
                        isActive
                          ? 'bg-white/15 text-white'
                          : 'text-green-200 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
          </details>
        )}
      </nav>

      <div className="border-t border-white/10 p-3 space-y-2">
        <button type="button" onClick={toggle} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-medium text-green-100 md:hidden">{theme === 'dark' ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}{theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}</button>
        <div className="flex justify-center">
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
              isPro() ? 'bg-yellow-500 text-yellow-900' : 'bg-green-600 text-white'
            }`}
          >
            {isPro() ? 'Pro' : 'Free'}
          </span>
        </div>

        <div className="flex items-center justify-center gap-2">
          <ProfileAvatar
            nombre={usuario?.nombre}
            apellido={usuario?.apellido}
            fotoUrl={usuario?.fotoPerfilUrl}
            encuadre={usuario?.fotoPerfilEncuadre}
            size="sm"
            className="border-green-200"
          />
          <p className="text-sm font-medium text-white">
            {usuario?.nombre} {usuario?.apellido}
          </p>
        </div>

        <div className="flex items-center justify-center gap-6 pt-2">
          <NavLink
            to="/novedades"
            onClick={onClose}
            className="text-green-300 hover:text-white transition-colors"
            title="Novedades"
          >
            <Sparkles size={20} />
          </NavLink>

          <NavLink
            to="/perfil"
            onClick={onClose}
            className="text-green-300 hover:text-white transition-colors"
            title="Mi Perfil"
          >
            <Settings size={20} />
          </NavLink>

          {isSuperAdmin && (
            <NavLink
              to="/admin"
              onClick={onClose}
              className="text-green-300 hover:text-white transition-colors"
              title="Panel Superadmin"
            >
              <Shield size={20} />
            </NavLink>
          )}

          <button
            onClick={handleLogout}
            className="text-green-300 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/10"
            title="Cerrar sesión"
          >
            <LogOut size={20} />
          </button>
        </div>
      </div>
    </aside>
  );
}
