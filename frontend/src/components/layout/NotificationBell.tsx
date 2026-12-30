import { useState, useRef, useEffect } from 'react';
import { Bell, AlertTriangle, Clock, PawPrint, X, Gift, UserPlus, Sparkles } from 'lucide-react';
import { animalLabel } from '../../lib/animalIdentity';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ganadoApi } from '../../api/ganado.api';
import { tareasApi } from '../../api/tareas.api';
import { getNotificaciones, marcarNotificacionLeida } from '../../api/notificaciones.api';
import { alertasApi } from '../../api/alertas.api';
import { useAuthStore } from '../../store/auth.store';
import type { Animal, Prenez, TareaRural } from '../../api/types';

interface Alerta {
  id: string;
  tipo: 'vencida' | 'prenez' | 'tarea_hoy' | 'referidos';
  titulo: string;
  sub: string;
  link: string;
  icon: typeof Bell;
  color: string;
  notificacionId?: string;
}

export default function NotificationBell() {
  const { orgId } = useParams<{ orgId: string }>();
  const organizacionId = Number(orgId);
  const usuario = useAuthStore((state) => state.usuario);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { data: animales } = useQuery<Animal[]>({ queryKey: ['ganado'], queryFn: () => ganadoApi.getAll() });
  const { data: tareas } = useQuery<TareaRural[]>({ queryKey: ['tareas'], queryFn: () => tareasApi.getAll() });
  const { data: notificaciones } = useQuery({
    queryKey: ['notificaciones'],
    queryFn: getNotificaciones,
    refetchInterval: 60000,
  });
  const esOwner = usuario?.organizaciones?.some(
    (organizacion) => organizacion.id === organizacionId && organizacion.propietarioId === usuario.id,
  ) ?? false;
  const resumenAlertasQuery = useQuery({
    queryKey: ['alertas-gestion-resumen', organizacionId],
    queryFn: alertasApi.resumenGestion,
    enabled: esOwner && organizacionId > 0,
    refetchInterval: 60000,
    retry: false,
  });
  const marcarLeida = useMutation({
    mutationFn: marcarNotificacionLeida,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notificaciones'] }),
  });

  // Cerrar al click afuera
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const alertas: Alerta[] = (notificaciones ?? [])
    .filter((notificacion) => !notificacion.leidaEn)
    .map((notificacion) => {
      const esAlertaOperativa = notificacion.tipo === 'ALERTA_OPERATIVA';
      const esNovedadProducto = notificacion.tipo === 'NOVEDAD_PRODUCTO';
      return {
        id: `notificacion-${notificacion.id}`,
        tipo: 'referidos' as const,
        titulo: notificacion.titulo,
        sub: notificacion.mensaje,
        link: notificacion.enlace || '/',
        icon: esAlertaOperativa
          ? AlertTriangle
          : esNovedadProducto
            ? Sparkles
            : notificacion.tipo === 'NUEVO_REGISTRO'
              ? UserPlus
              : Gift,
        color: esAlertaOperativa
          ? 'text-amber-700 bg-amber-50'
          : esNovedadProducto
            ? 'text-violet-700 bg-violet-50'
            : notificacion.tipo === 'NUEVO_REGISTRO'
              ? 'text-blue-700 bg-blue-50'
              : 'text-emerald-700 bg-emerald-50',
        notificacionId: notificacion.id,
      };
    });
  const today = new Date(); today.setHours(0, 0, 0, 0);

  // Tareas vencidas
  const vencidas = (tareas ?? []).filter((tarea) => {
    if (tarea.estado === 'COMPLETADA' || tarea.estado === 'CANCELADA') return false;
    return new Date(tarea.fechaProgramada) < today;
  });
  if (vencidas.length > 0) {
    alertas.push({
      id: 'tareas-vencidas',
      tipo: 'vencida',
      titulo: `${vencidas.length} tarea${vencidas.length > 1 ? 's' : ''} vencida${vencidas.length > 1 ? 's' : ''}`,
      sub: vencidas.slice(0, 2).map((tarea) => tarea.titulo).join(', ') + (vencidas.length > 2 ? '...' : ''),
      link: orgId ? `/org/${orgId}/tareas` : '/',
      icon: AlertTriangle,
      color: 'text-red-600 bg-red-50',
    });
  }

  // Tareas para hoy
  const paraHoy = (tareas ?? []).filter((tarea) => {
    if (tarea.estado === 'COMPLETADA' || tarea.estado === 'CANCELADA') return false;
    const d = new Date(tarea.fechaProgramada); d.setHours(0, 0, 0, 0);
    return d.getTime() === today.getTime();
  });
  if (paraHoy.length > 0) {
    alertas.push({
      id: 'tareas-hoy',
      tipo: 'tarea_hoy',
      titulo: `${paraHoy.length} tarea${paraHoy.length > 1 ? 's' : ''} para hoy`,
      sub: paraHoy.slice(0, 2).map((tarea) => tarea.titulo).join(', ') + (paraHoy.length > 2 ? '...' : ''),
      link: orgId ? `/org/${orgId}/tareas` : '/',
      icon: Clock,
      color: 'text-orange-600 bg-orange-50',
    });
  }

  // Preñeces próximas (≤ 14 días)
  const prenecesProximas = (animales ?? []).flatMap((animal) =>
    (animal.preneces ?? [])
      .filter((prenez: Prenez) => prenez.estado === 'EN_CURSO')
      .map((prenez) => {
        const parto = new Date(prenez.fechaEstimadaParto); parto.setHours(0, 0, 0, 0);
        const diff  = Math.ceil((parto.getTime() - today.getTime()) / 86400000);
        return { animal: animalLabel(animal), diff };
      })
      .filter((prenez) => prenez.diff >= 0 && prenez.diff <= 14)
  );
  if (prenecesProximas.length > 0) {
    const closest = prenecesProximas.sort((a, b) => a.diff - b.diff);
    alertas.push({
      id: 'preneces',
      tipo: 'prenez',
      titulo: `${closest.length} preñez${closest.length > 1 ? 'ces' : ''} próxima${closest.length > 1 ? 's' : ''} a parir`,
      sub: closest.slice(0, 2).map((prenez) => `${prenez.animal} (${prenez.diff === 0 ? 'hoy' : `en ${prenez.diff}d`})`).join(', '),
      link: orgId ? `/org/${orgId}/ganado` : '/',
      icon: PawPrint,
      color: 'text-pink-600 bg-pink-50',
    });
  }

  const count = Math.max(alertas.length, resumenAlertasQuery.data?.total ?? 0);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        aria-label="Ver notificaciones"
        aria-expanded={open}
        className="mobile-notification-trigger relative p-2 rounded-xl hover:bg-gray-100 transition-colors text-gray-500 hover:text-gray-700"
      >
        <Bell size={20} />
        {count > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div className="mobile-notification-panel absolute right-0 top-12 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <p className="font-semibold text-gray-900 text-sm">Notificaciones</p>
            <button onClick={() => setOpen(false)} aria-label="Cerrar notificaciones" className="text-gray-400 hover:text-gray-600">
              <X size={15} />
            </button>
          </div>

          {/* Alertas */}
          {alertas.length === 0 ? (
            <div className="px-4 py-8 text-center text-gray-400">
              <Bell size={28} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">Todo en orden, sin alertas</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
              {alertas.map(a => {
                const Icon = a.icon;
                return (
                  <Link
                    key={a.id}
                    to={a.link}
                    onClick={() => {
                      if (a.notificacionId) marcarLeida.mutate(a.notificacionId);
                      setOpen(false);
                    }}
                    className="flex items-start gap-3 px-4 py-3.5 hover:bg-gray-50 transition-colors"
                  >
                    <div className={`p-2 rounded-xl shrink-0 ${a.color}`}>
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900">{a.titulo}</p>
                      <p className="text-xs text-gray-500 mt-0.5 truncate">{a.sub}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
          {esOwner && (
            <Link
              to={`/org/${organizacionId}/alertas`}
              onClick={() => setOpen(false)}
              className="flex items-center justify-between gap-3 border-t border-gray-100 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <span className="inline-flex items-center gap-2"><Bell size={15} /> Centro de alertas</span>
              <span>{resumenAlertasQuery.data?.total ?? 0} activas</span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
