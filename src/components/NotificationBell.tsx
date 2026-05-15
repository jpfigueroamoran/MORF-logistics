"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, CheckCheck, Info, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  getMyNotificaciones,
  markNotificacionLeida,
  markAllNotificacionesLeidas,
  type Notificacion,
} from '@/app/actions/notifications';

function timeAgo(iso: string | null): string {
  if (!iso) return '—';
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'ahora mismo';
  if (m < 60) return `hace ${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h}h`;
  return `hace ${Math.floor(h / 24)}d`;
}

const TIPO_STYLES: Record<Notificacion['tipo'], { icon: typeof Info; iconClass: string; dotClass: string }> = {
  info:   { icon: Info,          iconClass: 'text-blue-500',   dotClass: 'bg-blue-400' },
  alerta: { icon: AlertTriangle, iconClass: 'text-amber-500',  dotClass: 'bg-amber-400' },
  exito:  { icon: CheckCircle2,  iconClass: 'text-emerald-500', dotClass: 'bg-emerald-400' },
};

interface NotificationBellProps {
  /** Light variant for dark backgrounds (monitor sidebar); default is dark-on-white */
  variant?: 'light' | 'dark';
}

export default function NotificationBell({ variant = 'dark' }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notificacion[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const result = await getMyNotificaciones(5);
    if (result.success && result.data) {
      setNotifs(result.data);
      setUnread(result.unread ?? 0);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [load]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const handleMarkRead = async (notif: Notificacion) => {
    if (notif.leido) return;
    await markNotificacionLeida(notif.id);
    setNotifs(prev => prev.map(n => n.id === notif.id ? { ...n, leido: true } : n));
    setUnread(prev => Math.max(0, prev - 1));
  };

  const handleMarkAll = async () => {
    setLoading(true);
    await markAllNotificacionesLeidas();
    setNotifs(prev => prev.map(n => ({ ...n, leido: true })));
    setUnread(0);
    setLoading(false);
  };

  const bellClass = variant === 'light'
    ? 'text-slate-400 hover:text-white hover:bg-slate-700'
    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100';

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen(v => !v)}
        className={`relative p-2 rounded-xl transition-colors ${bellClass}`}
        title="Notificaciones"
        aria-label="Notificaciones"
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 shadow-sm">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 z-[100] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Bell className="w-4 h-4 text-purple-500" /> Notificaciones
              {unread > 0 && (
                <span className="bg-red-100 text-red-600 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                  {unread} nueva{unread !== 1 ? 's' : ''}
                </span>
              )}
            </h3>
            {unread > 0 && (
              <button
                onClick={handleMarkAll}
                disabled={loading}
                className="flex items-center gap-1 text-[11px] font-semibold text-purple-600 hover:text-purple-800 transition-colors disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Marcar todas
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-50 max-h-72 overflow-y-auto">
            {notifs.length === 0 ? (
              <div className="py-8 text-center text-slate-400">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Sin notificaciones</p>
              </div>
            ) : notifs.map(n => {
              const style = TIPO_STYLES[n.tipo];
              const Icon = style.icon;
              return (
                <button
                  key={n.id}
                  onClick={() => handleMarkRead(n)}
                  className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-slate-50 ${!n.leido ? 'bg-purple-50/40' : ''}`}
                >
                  <div className={`mt-0.5 shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${!n.leido ? 'bg-white shadow-sm border border-slate-100' : 'bg-slate-50'}`}>
                    <Icon className={`w-3.5 h-3.5 ${style.iconClass}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs leading-relaxed ${!n.leido ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>
                      {n.mensaje}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">{timeAgo(n.createdAt)}</p>
                  </div>
                  {!n.leido && <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${style.dotClass}`} />}
                </button>
              );
            })}
          </div>

          <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50">
            <p className="text-[10px] text-slate-400 text-center">Últimas 5 notificaciones</p>
          </div>
        </div>
      )}
    </div>
  );
}
