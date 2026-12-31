import { useCallback, useState } from 'react';
import { Navigate, Outlet, useParams, useLocation } from 'react-router-dom';
import { Moon, Sun, Search, Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import NotificationBell from './NotificationBell';
import OrganizationSelector from './OrganizationSelector';
import GlobalSearch from './GlobalSearch';
import { useGlobalSearch } from './useGlobalSearch';
import OnboardingWizard from './OnboardingWizard';
import { useOnboarding } from './useOnboarding';
import { useThemeStore } from '../../store/theme.store';
import AiChat from '../ui/AiChat';
import DemoBanner from '../ui/DemoBanner';
import PageBackButton from './PageBackButton';
import ResponsablesEquipo from '../equipo/ResponsablesEquipo';
import { useAuthStore } from '../../store/auth.store';
import SectionGuide from './SectionGuide';
import MobileNavigation from './MobileNavigation';
import DailyActions from './DailyActions';
import SectionImports from '../ui/SectionImports';

export default function Layout() {
  const { orgId } = useParams<{ orgId: string }>();
  const { pathname } = useLocation();
  const [helpPath, setHelpPath] = useState<string|null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [helpScope, setHelpScope] = useState<string|null>(null);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const usuario = useAuthStore((state) => state.usuario);
  const activeOrgId = useAuthStore((state) => state.activeOrgId());
  const { theme, toggle } = useThemeStore();
  const { open: searchOpen, setOpen: setSearchOpen } = useGlobalSearch();
  const { show: showOnboarding, dismiss: dismissOnboarding } = useOnboarding(usuario?.id,Number(orgId));
  const isOwner = usuario?.organizaciones?.some((org) => org.id === Number(orgId) && org.propietarioId === usuario.id) ?? false;
  const onboardingScope = usuario?.id+':'+orgId;
  const canOnboard = isOwner&&!['demo@agromanager.ar','demoempresa@agromanager.ar'].includes(usuario?.email?.toLowerCase()??'');

  if (!activeOrgId && usuario?.empresas?.length) {
    return <Navigate to="/empresa/estado" replace />;
  }

  return (
    <div className={`app-shell ${Number(orgId) > 0 ? 'has-mobile-nav' : ''} min-h-screen bg-[#eaf1ed] dark:bg-gray-950`}>
      <a href="#app-main" className="sr-only fixed left-4 top-3 z-[100] rounded-lg bg-white px-4 py-3 font-semibold text-emerald-800 shadow-lg focus:not-sr-only">Ir al contenido</a>
      <DemoBanner />
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      {canOnboard&&(showOnboarding||helpScope===onboardingScope)&&<OnboardingWizard key={onboardingScope} onClose={()=>{dismissOnboarding();setHelpScope(null);}}/>}

      {/* Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30"
          onClick={closeSidebar}
        />
      )}

      <Sidebar
        open={sidebarOpen}
        onClose={closeSidebar}
      />

      {/* Topbar */}
      <header className="sticky top-0 z-20 bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 shadow-sm">
        <div className="mobile-topbar mx-auto flex h-16 max-w-[1100px] items-center gap-2 px-4 sm:gap-3 sm:px-6">
          <button
            onClick={() => setSidebarOpen(true)}
            className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-gray-200 px-2.5 text-gray-700 transition-colors hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            aria-label="Abrir menú"
            aria-controls="app-navigation"
            aria-expanded={sidebarOpen}
          >
            <Menu size={20} />
            <span className="hidden text-sm font-semibold sm:inline">Menú</span>
          </button>

          {/* Organization Selector */}
          <div className="min-w-0 flex-1 sm:flex-none"><OrganizationSelector /></div>

          <div className="mobile-topbar-actions ml-auto flex items-center gap-2">
            <button
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-sm text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <Search size={14} />
              <span>Buscar</span>
              <kbd className="text-[10px] bg-gray-100 dark:bg-gray-800 px-1 rounded border border-gray-200 dark:border-gray-600">Ctrl K</kbd>
            </button>
            <button
              onClick={() => setSearchOpen(true)}
              className="sm:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Buscar un campo, animal o tarea"
            >
              <Search size={18} />
            </button>
            <button
              onClick={toggle}
              title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
              aria-label={theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
              className="mobile-theme-toggle p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800 transition-colors"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <NotificationBell />
          </div>
        </div>
      </header>

      {/* Contenido centrado */}
      <main id="app-main" tabIndex={-1} className="mx-auto max-w-[1100px] px-4 py-6 outline-none sm:px-6 sm:py-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <PageBackButton />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {usuario&&<SectionImports key={pathname}/>}
            <button type="button" aria-expanded={helpPath===pathname} aria-controls="section-help" onClick={()=>setHelpPath(helpPath===pathname?null:pathname)} className="min-h-11 rounded-lg border border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-slate-800 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100">{helpPath===pathname?'Cerrar ayuda':'Ayuda'}</button>
          </div>
        </div>
        {helpPath===pathname&&<section id="section-help" aria-label="Ayuda de esta página" className="mb-6 rounded-2xl border border-slate-300 bg-white p-4 dark:border-slate-600 dark:bg-slate-900">
          <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-100">¿Necesitás una mano?</h2>
          {canOnboard&&<button type="button" onClick={()=>setHelpScope(onboardingScope)} className="mb-4 min-h-11 rounded-lg border border-emerald-600 bg-white px-3 py-2 text-sm font-semibold text-emerald-900 dark:bg-slate-900 dark:text-emerald-200">Primeros pasos</button>}
          <SectionGuide />
          {usuario&&<DailyActions orgId={Number(orgId)} owner={isOwner}/>}
        </section>}
        <Outlet />
        <ResponsablesEquipo />
      </main>

      <MobileNavigation onMenu={() => setSidebarOpen(true)} menuOpen={sidebarOpen} />
      <div className="app-assistant"><AiChat /></div>
    </div>
  );
}
