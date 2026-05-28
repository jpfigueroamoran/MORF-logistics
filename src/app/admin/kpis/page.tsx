"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getKPIStats, type KPIStats } from '@/app/actions/operations';
import { clearSession } from '@/app/actions/session';
import {
  BarChart3, TrendingUp, Clock, Star, DollarSign, Truck,
  CheckCircle2, AlertTriangle, ArrowLeft, Loader2, RefreshCw, LogOut,
} from 'lucide-react';
import Link from 'next/link';

function KPICard({
  label, value, sub, color = 'slate', icon: Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  color?: 'slate' | 'emerald' | 'purple' | 'teal' | 'amber' | 'red' | 'blue';
  icon: React.ElementType;
}) {
  const colors: Record<string, string> = {
    slate:   'border-slate-200 bg-white text-slate-900',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    purple:  'border-purple-200 bg-purple-50 text-purple-700',
    teal:    'border-teal-200 bg-teal-50 text-teal-700',
    amber:   'border-amber-200 bg-amber-50 text-amber-700',
    red:     'border-red-200 bg-red-50 text-red-700',
    blue:    'border-blue-200 bg-blue-50 text-blue-700',
  };
  const iconColors: Record<string, string> = {
    slate:   'text-slate-400',
    emerald: 'text-emerald-500',
    purple:  'text-purple-500',
    teal:    'text-teal-500',
    amber:   'text-amber-500',
    red:     'text-red-500',
    blue:    'text-blue-500',
  };

  return (
    <div className={`rounded-2xl border p-5 shadow-sm ${colors[color]}`}>
      <div className="flex items-start justify-between mb-2">
        <p className="text-xs font-semibold uppercase tracking-wider opacity-70">{label}</p>
        <Icon className={`w-4 h-4 ${iconColors[color]}`} />
      </div>
      <p className="text-3xl font-extrabold">{value}</p>
      {sub && <p className="text-xs opacity-60 mt-1">{sub}</p>}
    </div>
  );
}

function BarMini({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-bold text-slate-600 w-6 text-right">{value}</span>
    </div>
  );
}

export default function KPIsPage() {
  const router = useRouter();
  const [kpis, setKpis] = useState<KPIStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadKPIs = async (refreshing = false) => {
    if (refreshing) setIsRefreshing(true);
    const result = await getKPIStats();
    if (result.success && result.data) setKpis(result.data);
    setIsLoading(false);
    setIsRefreshing(false);
  };

  useEffect(() => { loadKPIs(); }, []);

  const handleLogout = async () => {
    await clearSession();
    router.push('/login');
  };

  const npsStars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const maxNPS = kpis ? Math.max(...kpis.npsDistribucion, 1) : 1;

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-12 pb-24">
      <div className="max-w-5xl mx-auto space-y-8">

        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 transition-colors font-semibold"
            >
              <ArrowLeft className="w-4 h-4" /> Administración
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="font-montserrat font-extrabold text-2xl text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-[#7C3AED]" /> KPIs Operativos
            </h1>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => loadKPIs(true)}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700 disabled:opacity-50 transition-colors bg-white border border-slate-200 px-3 py-2 rounded-xl shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs font-semibold bg-slate-900 hover:bg-red-600 text-white px-3 py-2 rounded-xl transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" /> Salir
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-32">
            <Loader2 className="w-8 h-8 animate-spin text-[#7C3AED]" />
          </div>
        ) : kpis ? (
          <>
            {/* SECCIÓN 1: RESUMEN GENERAL */}
            <section>
              <h2 className="font-bold text-slate-500 text-xs uppercase tracking-widest mb-3">Resumen General</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                <KPICard label="Total Viajes" value={String(kpis.totalViajes)} sub="Histórico acumulado" color="slate" icon={Truck} />
                <KPICard label="Entregados" value={String(kpis.totalEntregados)} sub="Completados" color="emerald" icon={CheckCircle2} />
                <KPICard label="Activos" value={String(kpis.totalActivos)} sub="En operación ahora" color="teal" icon={Activity} />
                <KPICard label="Intentos fallidos" value={String(kpis.totalIntentosFallidos)} sub="Total acumulado" color={kpis.totalIntentosFallidos > 0 ? 'amber' : 'slate'} icon={AlertTriangle} />
              </div>
            </section>

            {/* SECCIÓN 2: PUNTUALIDAD Y DWELL */}
            <section>
              <h2 className="font-bold text-slate-500 text-xs uppercase tracking-widest mb-3">Puntualidad y Terminal</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <KPICard
                  label="% ETA Cumplida"
                  value={kpis.etaTotal > 0 ? `${kpis.pctETACumplida}%` : '—'}
                  sub={kpis.etaTotal > 0 ? `${kpis.etaCumplidas} de ${kpis.etaTotal} viajes` : 'Sin datos aún'}
                  color={kpis.pctETACumplida >= 80 ? 'emerald' : kpis.pctETACumplida >= 60 ? 'amber' : 'red'}
                  icon={CheckCircle2}
                />
                <KPICard
                  label="Dwell Time Promedio"
                  value={kpis.dwellTimePromedio !== null ? `${kpis.dwellTimePromedio}h` : '—'}
                  sub="Horas en terminal (arribo → liberado)"
                  color={kpis.dwellTimePromedio !== null && kpis.dwellTimePromedio > 48 ? 'red' : 'teal'}
                  icon={Clock}
                />
                <KPICard
                  label="Costo / KM Promedio"
                  value={kpis.costoPorKmPromedio !== null ? `$${kpis.costoPorKmPromedio.toFixed(2)}` : '—'}
                  sub="MXN por kilómetro"
                  color="blue"
                  icon={TrendingUp}
                />
              </div>
            </section>

            {/* SECCIÓN 3: FINANCIERO */}
            <section>
              <h2 className="font-bold text-slate-500 text-xs uppercase tracking-widest mb-3">Financiero</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <KPICard
                  label="Comisión Total MORF"
                  value={`$${kpis.totalComisionMorf.toLocaleString('es-MX')}`}
                  sub="Suma de comisiones cerradas"
                  color="purple"
                  icon={DollarSign}
                />
                <KPICard
                  label="Margen Real Promedio"
                  value={kpis.margenPromedioMXN !== null ? `$${kpis.margenPromedioMXN.toLocaleString('es-MX')}` : '—'}
                  sub={kpis.margenPromedioPct !== null ? `${kpis.margenPromedioPct}% sobre tarifa` : 'Sin datos aún'}
                  color={kpis.margenPromedioPct !== null && kpis.margenPromedioPct < 10 ? 'red' : 'emerald'}
                  icon={TrendingUp}
                />
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">P&L Health</p>
                  {kpis.margenPromedioPct !== null ? (
                    <>
                      <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden mb-2">
                        <div
                          className={`h-full rounded-full transition-all ${kpis.margenPromedioPct >= 15 ? 'bg-emerald-500' : kpis.margenPromedioPct >= 8 ? 'bg-amber-400' : 'bg-red-500'}`}
                          style={{ width: `${Math.min(100, Math.max(0, kpis.margenPromedioPct * 2))}%` }}
                        />
                      </div>
                      <p className={`text-sm font-bold ${kpis.margenPromedioPct >= 15 ? 'text-emerald-600' : kpis.margenPromedioPct >= 8 ? 'text-amber-600' : 'text-red-600'}`}>
                        {kpis.margenPromedioPct >= 15 ? '✓ Margen saludable' : kpis.margenPromedioPct >= 8 ? '⚠ Margen ajustado' : '✕ Margen bajo — revisar costos'}
                      </p>
                    </>
                  ) : (
                    <p className="text-slate-400 text-sm">Entrega viajes con datos completos para ver el análisis.</p>
                  )}
                </div>
              </div>
            </section>

            {/* SECCIÓN 4: NPS */}
            <section>
              <h2 className="font-bold text-slate-500 text-xs uppercase tracking-widest mb-3">NPS Post-Entrega</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <KPICard
                  label="NPS Promedio"
                  value={kpis.npsPromedio !== null ? `${kpis.npsPromedio} / 5` : '—'}
                  sub={kpis.npsTotal > 0 ? `${kpis.npsTotal} calificación${kpis.npsTotal !== 1 ? 'es' : ''}` : 'Sin calificaciones aún'}
                  color={kpis.npsPromedio !== null && kpis.npsPromedio >= 4 ? 'emerald' : kpis.npsPromedio !== null && kpis.npsPromedio >= 3 ? 'amber' : 'slate'}
                  icon={Star}
                />
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Distribución de Calificaciones</p>
                  <div className="space-y-2">
                    {[5, 4, 3, 2, 1].map(n => (
                      <div key={n} className="flex items-center gap-2 text-xs">
                        <span className="text-amber-400 w-20 shrink-0 text-sm">{npsStars(n)}</span>
                        <BarMini
                          value={kpis.npsDistribucion[n - 1]}
                          max={maxNPS}
                          color={n >= 4 ? 'bg-emerald-400' : n === 3 ? 'bg-amber-400' : 'bg-red-400'}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* SECCIÓN 5: VIAJES POR MES */}
            {kpis.viajesPorMes.length > 0 && (
              <section>
                <h2 className="font-bold text-slate-500 text-xs uppercase tracking-widest mb-3">Actividad — Últimos 6 Meses</h2>
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                  <div className="space-y-3">
                    {kpis.viajesPorMes.map(m => (
                      <div key={m.mes} className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-slate-500 w-16 shrink-0 capitalize">{m.mes}</span>
                        <div className="flex-1 flex items-center gap-1 h-6">
                          <div
                            className="h-full bg-teal-200 rounded-l"
                            style={{ width: `${Math.round((m.total / Math.max(...kpis.viajesPorMes.map(x => x.total), 1)) * 100)}%` }}
                          />
                          <div
                            className="h-full bg-teal-500 rounded-r"
                            style={{ width: `${Math.round((m.entregados / Math.max(...kpis.viajesPorMes.map(x => x.total), 1)) * 100)}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-500 w-20 shrink-0 text-right">
                          {m.entregados}/{m.total} entregados
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-4 mt-4 pt-4 border-t border-slate-100">
                    <span className="flex items-center gap-1.5 text-xs text-slate-500">
                      <span className="w-3 h-3 rounded-sm bg-teal-200 inline-block" /> Total creados
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-slate-500">
                      <span className="w-3 h-3 rounded-sm bg-teal-500 inline-block" /> Entregados
                    </span>
                  </div>
                </div>
              </section>
            )}
          </>
        ) : (
          <div className="text-center py-16 text-slate-400">Error al cargar los KPIs. Verifica permisos de admin.</div>
        )}
      </div>
    </div>
  );
}

function Activity(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}
