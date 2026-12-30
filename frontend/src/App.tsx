import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/auth.store';
import { getProfile } from './api/users.api';
import { queryClient } from './lib/queryClient';
import { useMobileViewport } from './hooks/useMobileViewport';

import PrivateRoute from './components/layout/PrivateRoute';
import Layout from './components/layout/Layout';
import HomePage from './pages/home/HomePage';
const FuncionesPage = lazy(() => import('./pages/funciones/FuncionesPage'));
const ContactoPage = lazy(() => import('./pages/contacto/ContactoPage'));
const SobreNosotrosPage = lazy(() => import('./pages/sobre-nosotros/SobreNosotrosPage'));
const FuncionalidadesPage = lazy(() => import('./pages/funcionalidades/FuncionalidadesPage'));
const EmpresasPublicPage = lazy(() => import('./pages/empresas/EmpresasPublicPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const AceptarInvitacionPage = lazy(() => import('./pages/auth/AceptarInvitacionPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'));
const TermsPage = lazy(() => import('./pages/legal/TermsPage'));
const PrivacyPage = lazy(() => import('./pages/legal/PrivacyPage'));
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'));
const CamposPage = lazy(() => import('./pages/campos/CamposPage'));
const CampoDetailPage = lazy(() => import('./pages/campos/CampoDetailPage'));
const LoteDetailPage = lazy(() => import('./pages/campos/LoteDetailPage'));
const SiembrasPage = lazy(() => import('./pages/siembras/SiembrasPage'));
const InsumosPage = lazy(() => import('./pages/insumos/InsumosPage'));
const CultivosPage = lazy(() => import('./pages/cultivos/CultivosPage'));
const GanadoPage = lazy(() => import('./pages/ganado/GanadoPage'));
const TareasPage = lazy(() => import('./pages/tareas/TareasPage'));
const MaquinariasPage = lazy(() => import('./pages/maquinarias/MaquinariasPage'));
const MaquinariaDetailPage = lazy(() => import('./pages/maquinarias/MaquinariaDetailPage'));
const ReportesPage = lazy(() => import('./pages/reportes/ReportesPage'));
const FinanzasPage = lazy(() => import('./pages/finanzas/FinanzasPage'));
const ImportacionesPage = lazy(() => import('./pages/importaciones/ImportacionesPage'));
const CampaniasPage = lazy(() => import('./pages/campanias/CampaniasPage'));
const RentabilidadPage = lazy(() => import('./pages/rentabilidad/RentabilidadPage'));
const ClimaPage = lazy(() => import('./pages/clima/ClimaPage'));
const PreciosPage = lazy(() => import('./pages/precios/PreciosPage'));
const PerfilPage = lazy(() => import('./pages/perfil/PerfilPage'));
const AdminPage = lazy(() => import('./pages/admin/AdminPage'));
const AdminEmpresasPage = lazy(() => import('./pages/admin/AdminEmpresasPage'));
const AdminDigitalPage = lazy(() => import('./pages/admin/AdminDigitalPage'));
const SuscripcionExitosaPage = lazy(() => import('./pages/plan/SuscripcionExitosaPage'));
const AuditoriaPage = lazy(() => import('./pages/organizaciones/AuditoriaPage'));
const PermisosTemporalesPage = lazy(() => import('./pages/organizaciones/PermisosTemporalesPage'));
const RolesPage = lazy(() => import('./pages/organizaciones/RolesPage'));
const MiembrosInicioPage = lazy(() => import('./pages/miembros/MiembrosInicioPage'));
const InvitarMiembrosPage = lazy(() => import('./pages/miembros/InvitarMiembrosPage'));
const AdministracionPersonalPage = lazy(() => import('./pages/miembros/AdministracionPersonalPage'));
const AsignarTrabajoPage = lazy(() => import('./pages/miembros/AsignarTrabajoPage'));
const MiembrosTrabajosPage = lazy(() => import('./pages/miembros/MiembrosTrabajosPage'));
const EmpresasPage = lazy(() => import('./pages/empresas/EmpresasPage'));
const EmpresaDashboardPage = lazy(() => import('./pages/empresas/EmpresaDashboardPage'));
const EmpresaMiembrosPage = lazy(() => import('./pages/empresas/EmpresaMiembrosPage'));
const EmpresaOperacionPage = lazy(() => import('./pages/empresas/EmpresaOperacionPage'));
const EmpresaFinanzasPage = lazy(() => import('./pages/empresas/EmpresaFinanzasPage'));
const EmpresaRentabilidadPage = lazy(() => import('./pages/empresas/EmpresaRentabilidadPage'));
const EmpresaAuditoriaPage = lazy(() => import('./pages/empresas/EmpresaAuditoriaPage'));
const EmpresaExportacionesPage = lazy(() => import('./pages/empresas/EmpresaExportacionesPage'));
const EmpresaProduccionPage = lazy(() => import('./pages/empresas/EmpresaProduccionPage'));
const EmpresaReportesPage = lazy(() => import('./pages/empresas/EmpresaReportesPage'));
const EmpresaEstadoPage = lazy(() => import('./pages/empresas/EmpresaEstadoPage'));
const DemoEmpresaEntryPage = lazy(() => import('./pages/empresas/DemoEmpresaEntryPage'));
const DemoEmpresaWelcomePage = lazy(() => import('./pages/empresas/DemoEmpresaWelcomePage'));
const DemoPersonalEntryPage = lazy(() => import('./pages/demo/DemoPersonalEntryPage'));
const FrutihorticulturaPage = lazy(() => import('./pages/frutihorticultura/FrutihorticulturaPage'));
const TamboPage = lazy(() => import('./pages/tambo/TamboPage'));
const AvicolaPage = lazy(() => import('./pages/avicola/AvicolaPage'));
const YerbaPage = lazy(() => import('./pages/yerba/YerbaPage'));
const ProduccionPage = lazy(() => import('./pages/produccion/ProduccionPage'));
const CalculosPage = lazy(() => import('./pages/calculos/CalculosPage'));
const AplicacionesCalculatorPage = lazy(() => import('./pages/calculos/AplicacionesCalculatorPage'));
const SiembraCalculatorPage = lazy(() => import('./pages/calculos/SiembraCalculatorPage'));
const FertilizacionCalculatorPage = lazy(() => import('./pages/calculos/FertilizacionCalculatorPage'));
const MaquinariaCalculatorPage = lazy(() => import('./pages/calculos/MaquinariaCalculatorPage'));
const GanaderiaCalculatorPage = lazy(() => import('./pages/calculos/GanaderiaCalculatorPage'));
const EconomicosCalculatorPage = lazy(() => import('./pages/calculos/EconomicosCalculatorPage'));
const HistorialCalculosPage = lazy(() => import('./pages/calculos/HistorialCalculosPage'));
const AlertasPage = lazy(() => import('./pages/alertas/AlertasPage'));
const CentroAtencionPage = lazy(() => import('./pages/atencion/CentroAtencionPage'));
const NovedadesPage = lazy(() => import('./pages/novedades/NovedadesPage'));
const DesuscribirNovedadesPage = lazy(() => import('./pages/novedades/DesuscribirNovedadesPage'));
const SolucionesDigitalesPage = lazy(() => import('./pages/soluciones-digitales/SolucionesDigitalesPage'));
const DigitalDemoPage = lazy(() => import('./pages/soluciones-digitales/DigitalDemoPage'));

export default function App() {
  useMobileViewport();
  const { token, setAuth, setIsLoading, logout } = useAuthStore();

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    setIsLoading(true);

    getProfile()
      .then((profile) => {
        if (!mounted) return;

        const organizaciones = profile.organizaciones ?? [];

        const activeOrgId =
          profile.usuarioOrganizacionId ??
          (organizaciones.length === 1 ? organizaciones[0]?.id : null);

        setAuth(
          {
            id: profile.id,
            email: profile.email,
            nombre: profile.nombre,
            apellido: profile.apellido,
            rol: profile.rol || 'OPERADOR',
            plan: (profile.plan || 'FREE') as 'FREE' | 'PRO',
            rolGlobal: profile.rolGlobal,
            usuarioOrganizacionId: activeOrgId ?? null,
            organizaciones,
            empresas: profile.empresas,
            fotoPerfilUrl: profile.fotoPerfilUrl,
            fotoPerfilEncuadre: profile.fotoPerfilEncuadre,
          },
          token,
        );

        setIsLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        logout();
        setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, setAuth, setIsLoading, logout]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Toaster position="top-right" />
        <Suspense fallback={<div role="status" className="flex min-h-screen items-center justify-center gap-3 bg-gray-50 text-sm font-medium text-gray-600"><span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent" aria-hidden="true" />Cargando sección…</div>}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/funcionalidades" element={<FuncionalidadesPage />} />
          <Route path="/planes" element={<PreciosPage />} />
          <Route path="/precios" element={<Navigate to="/planes" replace />} />
          <Route path="/para-empresas" element={<EmpresasPublicPage />} />
          <Route path="/funciones" element={<FuncionesPage />} />
          <Route path="/contacto" element={<ContactoPage />} />
          <Route path="/sobre-nosotros" element={<SobreNosotrosPage />} />
          <Route path="/soluciones-digitales" element={<SolucionesDigitalesPage />} />
          <Route path="/soluciones-digitales/demos/:tipo" element={<DigitalDemoPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/demo" element={<DemoPersonalEntryPage />} />
          <Route path="/demo/empresa" element={<DemoEmpresaEntryPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/aceptar-invitacion" element={<AceptarInvitacionPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/desuscribir-novedades" element={<DesuscribirNovedadesPage />} />
          <Route path="/suscripcion-exitosa" element={<SuscripcionExitosaPage />} />
          <Route path="/terminos" element={<TermsPage />} />
          <Route path="/privacidad" element={<PrivacyPage />} />

          <Route element={<PrivateRoute />}>
            <Route path="/empresa/estado" element={<EmpresaEstadoPage />} />
            <Route element={<Layout />}>
              <Route path="/org/:orgId/dashboard" element={<DashboardPage />} />
              <Route path="/org/:orgId/alertas" element={<AlertasPage />} />
              <Route path="/org/:orgId/atencion" element={<CentroAtencionPage />} />
              <Route path="/org/:orgId/campos" element={<CamposPage />} />
              <Route path="/org/:orgId/campos/:id" element={<CampoDetailPage />} />
              <Route path="/org/:orgId/campos/:campoId/lotes/:loteId" element={<LoteDetailPage />} />
              <Route path="/org/:orgId/cultivos" element={<CultivosPage />} />
              <Route path="/org/:orgId/frutihorticultura" element={<FrutihorticulturaPage />} />
              <Route path="/org/:orgId/tambo" element={<TamboPage />} />
              <Route path="/org/:orgId/avicola" element={<AvicolaPage />} />
              <Route path="/org/:orgId/yerba" element={<YerbaPage />} />
              <Route path="/org/:orgId/produccion" element={<ProduccionPage />} />
              <Route path="/org/:orgId/calculos" element={<CalculosPage />} />
              <Route path="/org/:orgId/calculos/aplicaciones" element={<AplicacionesCalculatorPage />} />
              <Route path="/org/:orgId/calculos/siembra" element={<SiembraCalculatorPage />} />
              <Route path="/org/:orgId/calculos/fertilizacion" element={<FertilizacionCalculatorPage />} />
              <Route path="/org/:orgId/calculos/maquinaria" element={<MaquinariaCalculatorPage />} />
              <Route path="/org/:orgId/calculos/ganaderia" element={<GanaderiaCalculatorPage />} />
              <Route path="/org/:orgId/calculos/economicos" element={<EconomicosCalculatorPage />} />
              <Route path="/org/:orgId/calculos/historial" element={<HistorialCalculosPage />} />
              <Route path="/org/:orgId/siembras" element={<SiembrasPage />} />
              <Route path="/org/:orgId/insumos" element={<InsumosPage />} />
              <Route path="/org/:orgId/ganado" element={<GanadoPage />} />
              <Route path="/org/:orgId/tareas" element={<TareasPage />} />
              <Route path="/org/:orgId/miembros" element={<MiembrosInicioPage />} />
              <Route path="/org/:orgId/miembros/invitar" element={<InvitarMiembrosPage />} />
              <Route path="/org/:orgId/miembros/administracion" element={<AdministracionPersonalPage />} />
              <Route path="/org/:orgId/miembros/asignar-trabajo" element={<AsignarTrabajoPage />} />
              <Route path="/org/:orgId/miembros/trabajos" element={<MiembrosTrabajosPage />} />
              <Route path="/org/:orgId/maquinarias" element={<MaquinariasPage />} />
              <Route path="/org/:orgId/maquinarias/:id" element={<MaquinariaDetailPage />} />
              <Route path="/org/:orgId/reportes" element={<ReportesPage />} />
              <Route path="/org/:orgId/finanzas" element={<FinanzasPage />} />
              <Route path="/org/:orgId/importaciones" element={<ImportacionesPage />} />
              <Route path="/org/:orgId/campanias" element={<CampaniasPage />} />
              <Route path="/org/:orgId/rentabilidad" element={<RentabilidadPage />} />
              <Route path="/org/:orgId/clima" element={<ClimaPage />} />
              <Route path="/org/:orgId/auditoria" element={<AuditoriaPage />} />
              <Route path="/org/:orgId/permisos-temporales" element={<PermisosTemporalesPage />} />
              <Route path="/org/:orgId/roles" element={<RolesPage />} />
              <Route path="/empresas" element={<EmpresasPage />} />
              <Route path="/demo/empresa/recorrido" element={<DemoEmpresaWelcomePage />} />
              <Route path="/empresas/:empresaId/dashboard" element={<EmpresaDashboardPage />} />
              <Route path="/empresas/:empresaId/miembros" element={<EmpresaMiembrosPage />} />
              <Route path="/empresas/:empresaId/actividades" element={<EmpresaOperacionPage seccion="actividades" />} />
              <Route path="/empresas/:empresaId/maquinarias" element={<EmpresaOperacionPage seccion="maquinarias" />} />
              <Route path="/empresas/:empresaId/ganaderia" element={<EmpresaOperacionPage seccion="ganaderia" />} />
              <Route path="/empresas/:empresaId/finanzas" element={<EmpresaFinanzasPage />} />
              <Route path="/empresas/:empresaId/rentabilidad" element={<EmpresaRentabilidadPage />} />
              <Route path="/empresas/:empresaId/produccion" element={<EmpresaProduccionPage />} />
              <Route path="/empresas/:empresaId/reportes" element={<EmpresaReportesPage />} />
              <Route path="/empresas/:empresaId/auditoria" element={<EmpresaAuditoriaPage />} />
              <Route path="/empresas/:empresaId/exportaciones" element={<EmpresaExportacionesPage />} />
              <Route path="/perfil" element={<PerfilPage />} />
              <Route path="/novedades" element={<NovedadesPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/admin/empresas" element={<AdminEmpresasPage />} />
              <Route path="/admin/digital" element={<AdminDigitalPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
