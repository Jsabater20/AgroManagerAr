import { useState } from 'react';
import {
  Sprout, Map, Wheat, FlaskConical, ArrowRight, PawPrint, ClipboardList,
  AlertTriangle, TrendingUp, TrendingDown, DollarSign, Activity, Cloud, LifeBuoy, Save,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { useAuthStore } from '../../store/auth.store';
import { camposApi } from '../../api/campos.api';
import { siembrasApi } from '../../api/siembras.api';
import { insumosApi } from '../../api/insumos.api';
import { ganadoApi } from '../../api/ganado.api';
import { tareasApi } from '../../api/tareas.api';
import { finanzasApi } from '../../api/finanzas.api';
import {
  organizacionesApi,
  type ActividadProductiva,
} from '../../api/organizaciones.api';
import { StatCardSkeleton } from '../../components/ui/Skeleton';
import AiInsights from '../../components/ui/AiInsights';
import { WhatsAppIcon, WHATSAPP_BUSINESS_URL } from '../../components/ui/WhatsAppButton';
import { AlertasOperativasPanel } from '../../components/dashboard/AlertasOperativasPanel';
import { PromocionBienvenida } from '../../components/promociones/PromocionBienvenida';
import { ResumenHidricoDashboard } from '../../components/dashboard/ResumenHidricoDashboard';
import GettingStarted from '../../components/dashboard/GettingStarted';
import DetailSection from '../../components/ui/DetailSection';

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export default function DashboardPage() {
  const usuario = useAuthStore((s) => s.usuario);
  const { orgId } = useParams<{ orgId: string }>();
  const orgIdNum = Number(orgId || 0);
  const isOwner = usuario?.organizaciones?.some(
    (organizacion) => organizacion.id === orgIdNum && organizacion.propietarioId === usuario.id,
  ) ?? false;
  const isSuperAdmin = usuario?.rolGlobal === 'SUPERADMIN';
  const miembroActualQuery = useQuery({
    queryKey: ['miembro-actual', orgIdNum],
    queryFn: () => organizacionesApi.obtenerMiembroActual(orgIdNum),
    enabled: orgIdNum > 0 && !isOwner && !isSuperAdmin,
    retry: false,
  });
  const puedeVerDashboard =
    isOwner ||
    isSuperAdmin ||
    miembroActualQuery.data?.modulos.some(
      (modulo) => modulo.moduloNombre === 'Dashboard' && modulo.activo,
    ) === true;

  const { data: campos = [], isLoading: lCampos, isSuccess: camposCargados } = useQuery({ queryKey: ['campos', orgId], queryFn: () => camposApi.getAll(), enabled: puedeVerDashboard });
  const { data: siembras = [], isLoading: lSiembras } = useQuery({ queryKey: ['siembras', orgId], queryFn: () => siembrasApi.getAll(), enabled: puedeVerDashboard });
  const { data: insumos = [] } = useQuery({ queryKey: ['insumos', orgId], queryFn: () => insumosApi.getAll(), enabled: puedeVerDashboard });
  const { data: animales = [], isLoading: lAnimales } = useQuery({ queryKey: ['ganado', orgId], queryFn: () => ganadoApi.getAll(), enabled: puedeVerDashboard });
  const { data: tareas = [], isLoading: lTareas, isSuccess: tareasCargadas } = useQuery({ queryKey: ['tareas', orgId], queryFn: () => tareasApi.getAll(), enabled: puedeVerDashboard });
  const { data: finanzas = [], isLoading: lFinanzas, isSuccess: finanzasCargadas } = useQuery({ queryKey: ['finanzas', orgId], queryFn: () => finanzasApi.getAll(), enabled: puedeVerDashboard });

  if (!isOwner && !isSuperAdmin && miembroActualQuery.isLoading) {
    return <div className="py-12 text-center text-sm text-gray-500">Verificando permisos...</div>;
  }

  if (!puedeVerDashboard) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-8 text-center text-sm text-gray-600">
        <p>El propietario todavía no te habilitó el acceso al inicio.</p>
        <a
          href={WHATSAPP_BUSINESS_URL}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-4 py-2 font-semibold text-white transition-colors hover:bg-[#1fbd5a]"
        >
          <WhatsAppIcon size={18} />
          Consultar por WhatsApp
        </a>
      </div>
    );
  }

  const isLoading = lCampos || lSiembras || lAnimales;

  const totalCampos      = campos?.length ?? 0;
  const totalHectareas   = campos.reduce((a, campo) => a + campo.hectareas, 0);
  const siembrasEnCurso  = siembras.filter((siembra) => siembra.estado === 'EN_CURSO').length;
  const totalAnimales    = animales?.length ?? 0;
  const prenecesActivas  = animales.reduce((total, animal) => total + (animal.preneces ?? []).filter((prenez) => prenez.estado === 'EN_CURSO').length, 0);
  const tareasPendientes = tareas.filter((tarea) => tarea.estado === 'PENDIENTE' || tarea.estado === 'EN_CURSO').length;
  const tareasVencidas   = tareas.filter((tarea) => {
    if (tarea.estado === 'COMPLETADA' || tarea.estado === 'CANCELADA') return false;
    return new Date(tarea.fechaProgramada) < new Date(new Date().toDateString());
  });

  const ingresos = finanzas?.filter((f) => f.tipo === 'INGRESO').reduce((a, f) => a + f.monto, 0) ?? 0;
  const egresos  = finanzas?.filter((f) => f.tipo === 'EGRESO').reduce((a, f) => a + f.monto, 0) ?? 0;
  const saldo    = ingresos - egresos;

  const proximasTareas = [...(tareas ?? [])]
    .filter((t) => t.estado === 'PENDIENTE' || t.estado === 'EN_CURSO')
    .sort((a, b) => new Date(a.fechaProgramada).getTime() - new Date(b.fechaProgramada).getTime())
    .slice(0, 5);

  // Producción por mes
  const cosechasPorMes: Record<number, number> = {};
  siembras.forEach((siembra) =>
    (siembra.cosechas ?? []).forEach((cosecha) => {
      const m = new Date(cosecha.fechaCosecha).getMonth();
      cosechasPorMes[m] = (cosechasPorMes[m] ?? 0) + cosecha.totalKg;
    }),
  );
  const prodData = MESES.map((mes, i) => ({ mes, kg: cosechasPorMes[i] ?? 0 }));

  // Finanzas por mes
  const finByMes: Record<number, { ing: number; eg: number }> = {};
  finanzas?.forEach((f) => {
    const m = new Date(f.fecha).getMonth();
    if (!finByMes[m]) finByMes[m] = { ing: 0, eg: 0 };
    if (f.tipo === 'INGRESO') finByMes[m].ing += f.monto;
    else finByMes[m].eg += f.monto;
  });
  const finData = MESES.map((mes, i) => ({
    mes,
    Ingresos: finByMes[i]?.ing ?? 0,
    Egresos:  finByMes[i]?.eg  ?? 0,
  }));

  // Pie estados tareas
  const pieData = [
    { name: 'Pendiente',  value: tareas?.filter((t) => t.estado === 'PENDIENTE').length ?? 0,  color: '#fbbf24' },
    { name: 'En curso',   value: tareas?.filter((t) => t.estado === 'EN_CURSO').length ?? 0,   color: '#60a5fa' },
    { name: 'Completada', value: tareas?.filter((t) => t.estado === 'COMPLETADA').length ?? 0, color: '#34d399' },
  ].filter((d) => d.value > 0);

  const PRIORIDAD_DOT: Record<string, string> = {
    BAJA: 'bg-gray-400', MEDIA: 'bg-blue-500', ALTA: 'bg-orange-500', URGENTE: 'bg-red-500',
  };

  return (
    <div className="dashboard-shell space-y-6">
      {/* Header banner */}
      <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-slate-800 via-slate-700 to-emerald-800 shadow-lg">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(52,211,153,0.15),transparent_60%)]" />
        <div className="absolute -bottom-10 -right-10 w-52 h-52 rounded-full bg-emerald-500/5" />
        <div className="relative px-7 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* Avatar inicial */}
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-white font-bold text-lg shrink-0">
              {usuario?.nombre?.charAt(0).toUpperCase() ?? '?'}
            </div>
            <div>
              <p className="text-xs text-emerald-300/80 font-medium tracking-widest uppercase mb-0.5">{getGreeting()}</p>
              <h1 className="text-xl lg:text-2xl font-bold text-white leading-tight">
                {usuario?.nombre ?? 'Usuario'}
              </h1>
              <p className="text-slate-400 text-xs mt-0.5 capitalize">
                {new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
          </div>
          <Link to={`/org/${orgId}/reportes`} className="hidden sm:flex items-center gap-1.5 text-sm text-emerald-300 hover:text-white font-medium transition-colors shrink-0 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10">
            Ver reportes <ArrowRight size={14} />
          </Link>
        </div>
      </div>


      {isOwner && camposCargados && tareasCargadas && finanzasCargadas && <GettingStarted orgId={orgId!} hasCampos={totalCampos > 0} hasTareas={tareas.length > 0} hasMovimientos={finanzas.length > 0} />}

      <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-bold uppercase tracking-wider text-gray-500">Tu establecimiento en un vistazo</h2></div>
      {/* KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <KpiCard icon={Map}           color="emerald" label="Campos"           value={totalCampos}      sub={`${totalHectareas.toLocaleString('es-AR')} ha`}  to={`/org/${orgId}/campos`} />
            <KpiCard icon={Sprout}        color="green"   label="Siembras activas" value={siembrasEnCurso}  sub={`${insumos?.length ?? 0} insumos`}               to={`/org/${orgId}/siembras`} />
            <KpiCard icon={PawPrint}      color="pink"    label="Animales"         value={totalAnimales}    sub={`${prenecesActivas} preñeces`}                   to={`/org/${orgId}/ganado`} />
            <KpiCard
              icon={ClipboardList}
              color={tareasVencidas.length > 0 ? 'red' : 'blue'}
              label="Tareas"
              value={tareasPendientes}
              sub={tareasVencidas.length > 0 ? `${tareasVencidas.length} vencidas ⚠` : 'Al día'}
              to={`/org/${orgId}/tareas`}
              alert={tareasVencidas.length > 0}
            />
          </>
        )}
      </div>


      <AlertasOperativasPanel organizacionId={orgIdNum} />

      {/* Weather strip */}
      <WeatherStrip orgId={orgId} campo={campos[0]} />

      {/* Tareas + Pie + AI */}
      <div className="grid grid-cols-1 gap-6">
        {/* Próximas tareas */}
        <div className="bg-white dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/40 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <ClipboardList size={16} className="text-green-500" /> Próximas tareas
            </h2>
            <Link to={`/org/${orgId}/tareas`} className="text-xs text-green-700 font-medium flex items-center gap-1">
              Ver todas <ArrowRight size={11} />
            </Link>
          </div>
          {lTareas ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-12 bg-gray-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : proximasTareas.length === 0 ? (
            <div className="text-center py-10 text-gray-300">
              <Activity size={28} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">No hay tareas pendientes</p>
            </div>
          ) : (
            <div className="space-y-2">
              {proximasTareas.map((t) => {
                const today = new Date(); today.setHours(0, 0, 0, 0);
                const diff  = Math.ceil((new Date(t.fechaProgramada).getTime() - today.getTime()) / 86400000);
                const overdue = diff < 0;
                return (
                  <div key={t.id} className={`flex items-center justify-between px-4 py-3 rounded-xl border transition-colors ${
                    overdue ? 'border-red-200/60 dark:border-red-900/40 bg-red-50/60 dark:bg-red-900/20' : 'border-gray-100 dark:border-gray-700/50 bg-gray-50 dark:bg-gray-700/30 hover:bg-gray-100 dark:hover:bg-gray-700/50'
                  }`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${PRIORIDAD_DOT[t.prioridad]}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{t.titulo}</p>
                        {t.campo && <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{t.campo.nombre}</p>}
                      </div>
                    </div>
                    <span className={`shrink-0 ml-3 text-xs font-semibold whitespace-nowrap ${overdue ? 'text-red-600' : diff === 0 ? 'text-orange-600' : 'text-gray-400'}`}>
                      {overdue
                        ? <span className="flex items-center gap-1">Hace {Math.abs(diff)}d <AlertTriangle size={10} /></span>
                        : diff === 0 ? 'Hoy'
                        : diff === 1 ? 'Mañana'
                        : `En ${diff}d`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>


      <DetailSection title="Análisis y resultados" description="Consultá ingresos, gastos y gráficos de producción cuando los necesites.">
      {/* Resumen financiero */}
      {!lFinanzas && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FinCard label="Ingresos" value={ingresos} icon={TrendingUp}   color="text-emerald-600 dark:text-emerald-400" bg="bg-emerald-50 dark:bg-emerald-900/30" />
          <FinCard label="Egresos"  value={egresos}  icon={TrendingDown}  color="text-red-600 dark:text-red-400"     bg="bg-red-50 dark:bg-red-900/30" />
          <FinCard label="Saldo"    value={saldo}    icon={DollarSign}   color={saldo >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-red-600 dark:text-red-400'} bg={saldo >= 0 ? 'bg-blue-50 dark:bg-blue-900/30' : 'bg-red-50 dark:bg-red-900/30'} />
        </div>
      )}

      {/* Gráficos */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Producción por mes */}
        <div className="bg-white dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/40 shadow-sm p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Wheat size={16} className="text-green-500" /> Producción anual
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">Kg cosechados por mes</p>
            </div>
            <Link to={`/org/${orgId}/reportes`} className="text-xs text-green-700 font-medium flex items-center gap-1">
              Detalle <ArrowRight size={11} />
            </Link>
          </div>
          {prodData.every((d) => d.kg === 0) ? (
            <EmptyChart label="No hay cosechas registradas" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={prodData} barSize={26}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} axisLine={false} tickLine={false}
                  tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}t` : String(v))} />
                <Tooltip
                  formatter={(v) => [`${Number(v).toLocaleString('es-AR')} kg`, 'Producción']}
                  contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontSize: 12 }}
                />
                <Bar dataKey="kg" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Ingresos vs Egresos */}
        <div className="bg-white dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/40 shadow-sm p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <DollarSign size={16} className="text-blue-500" /> Finanzas por mes
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">Ingresos vs egresos</p>
            </div>
            <Link to={`/org/${orgId}/finanzas`} className="text-xs text-green-700 font-medium flex items-center gap-1">
              Ver finanzas <ArrowRight size={11} />
            </Link>
          </div>
          {finData.every((d) => d.Ingresos === 0 && d.Egresos === 0) ? (
            <EmptyChart label="No hay movimientos financieros" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={finData} barSize={14}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} axisLine={false} tickLine={false}
                  tickFormatter={(v: number) => (v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`)} />
                <Tooltip
                  formatter={(v, n) => [`$${Number(v).toLocaleString('es-AR')}`, String(n)]}
                  contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Ingresos" fill="#34d399" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Egresos"  fill="#f87171" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

        {/* Pie estado de tareas */}
        <div className="bg-white dark:bg-gray-800/70 rounded-2xl border border-gray-100 dark:border-gray-700/40 shadow-sm p-6">
          <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2 mb-4">
            <Activity size={16} className="text-purple-500" /> Estado de tareas
          </h2>
          {pieData.length === 0 ? (
            <EmptyChart label="Sin tareas registradas" />
          ) : (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                    {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip
                    formatter={(v, n) => [Number(v), String(n)]}
                    contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-3 space-y-2">
                {pieData.map((d) => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                      <span className="text-gray-600 dark:text-gray-400">{d.name}</span>
                    </div>
                    <span className="font-semibold text-gray-900 dark:text-white">{d.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      {/* AI Insights */}
      <AiInsights />

      {/* Quick stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <QuickStat label="Total cosechas" value={siembras.reduce((total, siembra) => total + (siembra.cosechas?.length ?? 0), 0)} unit="cosechas" to={`/org/${orgId}/reportes`} />
        <QuickStat label="Lotes activos"  value={campos.reduce((total, campo) => total + (campo.lotes?.length ?? 0), 0)} unit="lotes" to={`/org/${orgId}/campos`} />
        <QuickStat label="Insumos"        value={insumos?.length ?? 0}                                                                             unit="tipos"    to={`/org/${orgId}/insumos`} />
        <QuickStat label="Total producción"
          value={siembras.reduce((total, siembra) => total + (siembra.cosechas ?? []).reduce((subtotal, cosecha) => subtotal + cosecha.totalKg, 0), 0)}
          unit="kg" to={`/org/${orgId}/reportes`} big />
      </div>


      </DetailSection>

      <DetailSection title="Agua y prevención" description="Revisá el riesgo hídrico y las acciones preventivas de tus campos.">
        <ResumenHidricoDashboard organizacionId={orgIdNum} />
      </DetailSection>

      {isOwner && <DetailSection title="Configuración del establecimiento" description="Definí las actividades que realizás y consultá el panel de producción.">
      {isOwner && <PerfilProductivoCard orgId={orgIdNum} />}

      {isOwner && (
        <Link to={`/org/${orgId}/produccion`} className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm transition-colors hover:border-emerald-300 dark:border-emerald-900/60 dark:bg-gray-800">
          <span><span className="text-sm font-bold text-gray-900 dark:text-white">Panel de producción</span><span className="mt-1 block text-sm text-gray-500 dark:text-gray-400">Reuní los indicadores de todas las actividades de este establecimiento.</span></span><ArrowRight className="text-emerald-600" size={20} />
        </Link>
      )}
      </DetailSection>}

      <section className="flex flex-col gap-4 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5 dark:border-emerald-900/50 dark:bg-emerald-950/20 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-emerald-100 p-2.5 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
            <LifeBuoy size={20} />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900 dark:text-white">¿Necesitás ayuda?</h2>
            <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300">
              Escribinos para resolver dudas sobre tu cuenta, equipo o plan.
            </p>
          </div>
        </div>
        <a
          href={WHATSAPP_BUSINESS_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1fbd5a]"
        >
          <WhatsAppIcon size={18} />
          Hablar por WhatsApp
        </a>
      </section>

      <PromocionBienvenida organizacionId={orgIdNum} />
    </div>
  );
}

// ── Sub-componentes ────────────────────────────────────────────────────────────

const ACTIVIDADES_PRODUCTIVAS: Array<{
  value: ActividadProductiva;
  label: string;
  descripcion: string;
}> = [
  { value: 'AGRICOLA', label: 'Agricultura', descripcion: 'Cultivos, siembras y cosechas.' },
  { value: 'GANADERIA', label: 'Ganadería', descripcion: 'Rodeo, sanidad y reproducción.' },
  { value: 'TAMBO', label: 'Tambo / Lácteos', descripcion: 'Producción de leche y ordeñe.' },
  { value: 'AVICOLA', label: 'Avícola', descripcion: 'Aves, postura o producción.' },
  { value: 'FRUTIHORTICOLA', label: 'Frutihorticultura', descripcion: 'Frutas, hortalizas e invernaderos.' },
  { value: 'YERBA', label: 'Yerba mate', descripcion: 'Lotes y producción yerbatera.' },
];

function PerfilProductivoCard({ orgId }: { orgId: number }) {
  const queryClient = useQueryClient();
  const perfilQuery = useQuery({
    queryKey: ['actividad-productiva', orgId],
    queryFn: () => organizacionesApi.obtenerActividadProductiva(orgId),
    enabled: orgId > 0,
  });
  type EdicionPerfilProductivo = {
    origen: NonNullable<typeof perfilQuery.data>;
    actividades: ActividadProductiva[];
    actividadPrincipal: ActividadProductiva | '';
  };
  const [edicion, setEdicion] = useState<EdicionPerfilProductivo | null>(null);
  const edicionActual = edicion?.origen === perfilQuery.data ? edicion : null;
  const actividades = edicionActual?.actividades ?? perfilQuery.data?.actividades ?? [];
  const actividadPrincipal =
    edicionActual?.actividadPrincipal ?? perfilQuery.data?.actividadPrincipal ?? '';

  const actualizarEdicion = (
    cambios: Partial<Pick<EdicionPerfilProductivo, 'actividades' | 'actividadPrincipal'>>,
  ) => {
    const origen = perfilQuery.data;
    if (!origen) return;
    setEdicion((actual) => {
      const base: EdicionPerfilProductivo = actual?.origen === origen
        ? actual
        : {
            origen,
            actividades: origen.actividades,
            actividadPrincipal: origen.actividadPrincipal ?? '',
          };
      return { ...base, ...cambios };
    });
  };

  const actualizarMutation = useMutation({
    mutationFn: () =>
      organizacionesApi.actualizarActividadProductiva(orgId, {
        actividadPrincipal: actividadPrincipal as ActividadProductiva,
        actividades,
      }),
    onSuccess: () => {
      setEdicion(null);
      queryClient.invalidateQueries({ queryKey: ['actividad-productiva', orgId] });
    },
  });

  const alternarActividad = (actividad: ActividadProductiva) => {
    const siguiente = actividades.includes(actividad)
      ? actividades.filter((item) => item !== actividad)
      : [...actividades, actividad];
    const actividadPrincipalSiguiente: ActividadProductiva | '' =
      siguiente.includes(actividadPrincipal as ActividadProductiva)
        ? actividadPrincipal
        : siguiente[0] ?? '';
    actualizarEdicion({
      actividades: siguiente,
      actividadPrincipal: actividadPrincipalSiguiente,
    });
  };

  const puedeGuardar =
    actividades.length > 0 &&
    actividadPrincipal !== '' &&
    actividades.includes(actividadPrincipal);

  if (perfilQuery.isLoading) {
    return <div className="h-48 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />;
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800/70">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Configuración del establecimiento
          </p>
          <h2 className="mt-1 text-lg font-bold text-gray-900 dark:text-white">Perfil productivo</h2>
          <p className="mt-1 max-w-2xl text-sm text-gray-600 dark:text-gray-300">
            Elegí a qué se dedica este establecimiento. Más adelante esto organizará sus indicadores y herramientas.
          </p>
        </div>
        <span className="w-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
          No cambia tu plan
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ACTIVIDADES_PRODUCTIVAS.map((actividad) => {
          const seleccionada = actividades.includes(actividad.value);
          return (
            <label
              key={actividad.value}
              className={`cursor-pointer rounded-xl border p-3 transition-colors ${
                seleccionada
                  ? 'border-emerald-400 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/30'
                  : 'border-gray-200 hover:border-emerald-200 dark:border-gray-700 dark:hover:border-emerald-800'
              }`}
            >
              <input
                type="checkbox"
                checked={seleccionada}
                onChange={() => alternarActividad(actividad.value)}
                className="sr-only"
              />
              <p className="text-sm font-semibold text-gray-900 dark:text-white">{actividad.label}</p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{actividad.descripcion}</p>
            </label>
          );
        })}
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-gray-100 pt-4 dark:border-gray-700 sm:flex-row sm:items-end sm:justify-between">
        <label className="block w-full sm:max-w-sm">
          <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-200">
            Actividad principal
          </span>
          <select
            value={actividadPrincipal}
            onChange={(event) =>
              actualizarEdicion({ actividadPrincipal: event.target.value as ActividadProductiva })
            }
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-emerald-500 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
            disabled={!actividades.length}
          >
            <option value="">Seleccioná una actividad</option>
            {ACTIVIDADES_PRODUCTIVAS.filter((actividad) => actividades.includes(actividad.value)).map(
              (actividad) => (
                <option key={actividad.value} value={actividad.value}>
                  {actividad.label}
                </option>
              ),
            )}
          </select>
        </label>
        <button
          type="button"
          onClick={() => actualizarMutation.mutate()}
          disabled={!puedeGuardar || actualizarMutation.isPending}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save size={16} />
          {actualizarMutation.isPending ? 'Guardando...' : 'Guardar perfil'}
        </button>
      </div>

      {actividades.includes('FRUTIHORTICOLA') && (
        <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/25">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-emerald-900 dark:text-emerald-100">Ya podés registrar huertas, invernaderos y montes frutales con su cosecha por calidad.</p>
            <Link to={`/org/${orgId}/frutihorticultura`} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800">Abrir Frutihorticultura</Link>
          </div>
        </div>
      )}

      {actividades.includes('TAMBO') && (
        <div className="mt-3 rounded-xl border border-sky-100 bg-sky-50/70 p-3 dark:border-sky-900/60 dark:bg-sky-950/25">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-sky-900 dark:text-sky-100">Registrá el ordeñe por vaca o por tanque y seguí la producción del establecimiento.</p>
            <Link to={`/org/${orgId}/tambo`} className="rounded-lg bg-sky-700 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-800">Abrir Tambo</Link>
          </div>
        </div>
      )}

      {actividades.includes('AVICOLA') && (
        <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50/70 p-3 dark:border-amber-900/60 dark:bg-amber-950/25">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-amber-900 dark:text-amber-100">Organizá galpones y registrá postura, alimento y mortandad todos los días.</p>
            <Link to={`/org/${orgId}/avicola`} className="rounded-lg bg-amber-600 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-700">Abrir Avícola</Link>
          </div>
        </div>
      )}

      {actividades.includes('YERBA') && (
        <div className="mt-3 rounded-xl border border-green-100 bg-green-50/70 p-3 dark:border-green-900/60 dark:bg-green-950/25">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-green-900 dark:text-green-100">Registrá cuadros yerbateros y seguí la cosecha de hoja verde y yerba canchada.</p>
            <Link to={`/org/${orgId}/yerba`} className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800">Abrir Yerba mate</Link>
          </div>
        </div>
      )}

      {actualizarMutation.isSuccess && (
        <p className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
          Perfil productivo actualizado.
        </p>
      )}
      {actualizarMutation.isError && (
        <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-300">
          No se pudo actualizar el perfil. Intentá nuevamente.
        </p>
      )}
    </section>
  );
}

const COLOR_MAP: Record<string, { bg: string; icon: string; ring: string }> = {
  emerald: { bg: 'bg-emerald-50 dark:bg-emerald-900/30', icon: 'text-emerald-600 dark:text-emerald-400', ring: 'ring-emerald-100 dark:ring-emerald-800/40' },
  green:   { bg: 'bg-green-50 dark:bg-green-900/30',   icon: 'text-green-600 dark:text-green-400',   ring: 'ring-green-100 dark:ring-green-800/40'   },
  pink:    { bg: 'bg-pink-50 dark:bg-pink-900/30',    icon: 'text-pink-600 dark:text-pink-400',    ring: 'ring-pink-100 dark:ring-pink-800/40'    },
  blue:    { bg: 'bg-blue-50 dark:bg-blue-900/30',    icon: 'text-blue-600 dark:text-blue-400',    ring: 'ring-blue-100 dark:ring-blue-800/40'    },
  red:     { bg: 'bg-red-50 dark:bg-red-900/30',     icon: 'text-red-600 dark:text-red-400',     ring: 'ring-red-100 dark:ring-red-800/40'     },
};

function KpiCard({ icon: Icon, color, label, value, sub, to, alert }: {
  icon: typeof Map; color: string; label: string; value: number; sub: string; to: string; alert?: boolean;
}) {
  const c = COLOR_MAP[color] ?? COLOR_MAP.blue;
  return (
    <Link to={to} className="bg-white dark:bg-gray-800/70 rounded-2xl p-5 shadow-[0_5px_16px_rgba(23,41,31,0.08)] border border-gray-200 dark:border-gray-700/40 hover:shadow-md hover:-translate-y-0.5 transition-all group relative overflow-hidden">
      {alert && <div className="absolute top-0 right-0 w-16 h-16 bg-red-500/5 rounded-bl-full" />}
      <div className={`inline-flex p-2.5 rounded-xl ${c.bg} ring-4 ${c.ring} mb-4`}>
        <Icon size={20} className={c.icon} />
      </div>
      <p className="text-3xl font-bold text-gray-900 dark:text-white leading-none">{value.toLocaleString('es-AR')}</p>
      <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mt-1.5 group-hover:text-green-500 transition-colors">{label}</p>
      <p className={`text-xs mt-0.5 font-medium ${alert ? 'text-red-500 dark:text-red-400' : 'text-gray-500 dark:text-gray-500'}`}>{sub}</p>
    </Link>
  );
}

function FinCard({ label, value, icon: Icon, color, bg }: {
  label: string; value: number; icon: typeof DollarSign; color: string; bg: string;
}) {
  return (
    <div className="bg-white dark:bg-gray-800/70 rounded-2xl p-5 shadow-[0_5px_16px_rgba(23,41,31,0.08)] border border-gray-200 dark:border-gray-700/40 flex items-center gap-4">
      <div className={`p-3 rounded-xl ${bg}`}>
        <Icon size={20} className={color} />
      </div>
      <div>
        <p className="text-xs text-gray-500 dark:text-gray-500 font-medium mb-0.5">{label}</p>
        <p className={`text-xl font-bold ${color}`}>
          ${Math.abs(value).toLocaleString('es-AR')}
        </p>
      </div>
    </div>
  );
}

function QuickStat({ label, value, unit, to, big }: {
  label: string; value: number; unit: string; to: string; big?: boolean;
}) {
  return (
    <Link to={to} className="bg-white dark:bg-gray-800/70 rounded-xl p-4 shadow-[0_5px_16px_rgba(23,41,31,0.08)] border border-gray-200 dark:border-gray-700/40 hover:shadow-md hover:-translate-y-0.5 transition-all">
      <p className={`font-bold text-gray-900 dark:text-white leading-none ${big ? 'text-2xl' : 'text-xl'}`}>
        {value.toLocaleString('es-AR')}
      </p>
      <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{label}</p>
      <p className="text-[10px] text-gray-400 dark:text-gray-500">{unit}</p>
    </Link>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center h-44 text-gray-300 text-sm flex-col gap-2">
      <FlaskConical size={24} className="opacity-30" />
      <span>{label}</span>
    </div>
  );
}

// ─── Weather strip ─────────────────────────────────────────────────────────────
function WeatherStrip({ orgId, campo }: { orgId?: string; campo?: { id: number; nombre: string } }) {
  return (
    <Link
      to={orgId ? `/org/${orgId}/clima` : '/clima'}
      className="flex items-center justify-between gap-4 bg-linear-to-r from-blue-600 to-sky-500 dark:from-blue-700 dark:to-sky-600 rounded-2xl px-5 py-3.5 text-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group"
    >
      <div className="flex items-center gap-3">
        <Cloud size={20} className="opacity-70 shrink-0" />
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-bold">Clima del establecimiento</span>
          {campo && <><span className="hidden sm:inline text-xs opacity-60">·</span><span className="hidden sm:inline text-xs opacity-80">{campo.nombre}</span></>}
        </div>
      </div>
      <div className="hidden md:block text-xs opacity-80">Consultá el pronóstico y registrá lluvias reales</div>
      <div className="flex items-center gap-1 text-xs font-medium opacity-80 group-hover:opacity-100 shrink-0">
        Ver clima completo <ArrowRight size={13} />
      </div>
    </Link>
  );
}
