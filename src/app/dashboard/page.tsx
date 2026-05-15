"use client";

import React, { useState, useEffect } from 'react';
import {
  PackageCheck, Clock, TrendingDown, Timer,
  MapPin, Navigation, FileText, Download, CheckCircle2,
  AlertCircle, BarChart3, Truck, Building,
  Settings, X, PiggyBank, Map, Satellite,
  Users, Copy, Check, Link as LinkIcon, Loader2
} from 'lucide-react';
import TrackingView from '@/components/TrackingView';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import CartaPorteForm from '@/components/CartaPorteForm';
import { getMyViajes, type Viaje } from '@/app/actions/operations';
import {
  createInvitacion, getInvitacionActiva, revokeInvitacion,
  type DuracionHoras, type InvitacionData,
} from '@/app/actions/invitaciones';

// ═══════════════════════════════════════════
// STATIC CHART DATA
// ═══════════════════════════════════════════

const monthlyVolume = [
  { name: 'Ene', contenedores: 15 },
  { name: 'Feb', contenedores: 22 },
  { name: 'Mar', contenedores: 28 },
  { name: 'Abr', contenedores: 35 },
  { name: 'May', contenedores: 42 },
  { name: 'Jun', contenedores: 50 },
];

function formatFecha(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ═══════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════

function formatMXN(n: number) {
  return n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
}

// T2: Dynamic savings — uses real Entregado trips from Firestore
function calcularAhorros(viajes: Viaje[], costoPorDia: number): { total: number; detalles: { id: string; dias: number; ahorro: number }[] } {
  const detalles: { id: string; dias: number; ahorro: number }[] = [];
  for (const t of viajes) {
    if (t.estatus !== 'Entregado') continue;
    const fechaVenc = t.datosCartaPorte?.fechaVencimientoDiasLibres;
    const fechaSalida = t.fechaSalidaReal;
    if (!fechaVenc || !fechaSalida) continue;
    const salida = new Date(fechaSalida);
    const vencimiento = new Date(fechaVenc);
    const diffMs = vencimiento.getTime() - salida.getTime();
    const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (dias > 0) {
      detalles.push({ id: t.id, dias, ahorro: dias * costoPorDia });
    }
  }
  const total = detalles.reduce((sum, d) => sum + d.ahorro, 0);
  return { total, detalles };
}

function diasLibresRestantes(viaje: Viaje): number | null {
  const fecha = viaje.datosCartaPorte?.fechaVencimientoDiasLibres;
  if (!fecha) return null;
  const venc = new Date(fecha);
  return Math.ceil((venc.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

// T1: Returns urgency border/bg classes and a human-readable label for días libres expiry
function getUrgencyColor(viaje: Viaje): { border: string; label: string } | null {
  const fecha = viaje.datosCartaPorte?.fechaVencimientoDiasLibres;
  if (!fecha) return null;
  const msLeft = new Date(fecha).getTime() - Date.now();
  const hoursLeft = msLeft / (1000 * 60 * 60);
  if (hoursLeft < 0) {
    return { border: 'border-2 border-red-500 animate-pulse bg-red-50', label: '🚨 Días libres vencidos — riesgo de demurrage' };
  }
  if (hoursLeft < 48) {
    const h = Math.ceil(hoursLeft);
    return { border: 'border-2 border-red-500 animate-pulse bg-red-50', label: `🚨 Vence en ${h}h — retira urgente` };
  }
  if (hoursLeft < 96) {
    const d = Math.ceil(hoursLeft / 24);
    return { border: 'border-2 border-yellow-400 bg-yellow-50', label: `⚠️ Vence en ${d} días — planifica retiro` };
  }
  return null;
}

// ═══════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════

function DuracionSelector({ value, onChange }: { value: DuracionHoras; onChange: (v: DuracionHoras) => void }) {
  const opts: { label: string; value: DuracionHoras }[] = [
    { label: '24 horas', value: 24 },
    { label: '48 horas', value: 48 },
    { label: '72 horas', value: 72 },
    { label: '7 días', value: 168 },
  ];
  return (
    <div className="grid grid-cols-4 gap-1.5 bg-slate-100 p-1 rounded-xl">
      {opts.map(o => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
            value === o.value ? 'bg-white text-purple-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const [trips, setTrips] = useState<Viaje[]>([]);
  const [empresa, setEmpresa] = useState<string>('');
  const [clienteUid, setClienteUid] = useState<string>('');
  const [isLoadingTrips, setIsLoadingTrips] = useState(true);
  const [costoPorDia, setCostoPorDia] = useState(3500);
  const [inputCosto, setInputCosto] = useState('3500');
  const [showConfig, setShowConfig] = useState(false);
  const [mapaModal, setMapaModal] = useState<{
    id: string;
    url: string | null;
    origen: string;
    destino: string;
    progreso: number;
    eta: string;
  } | null>(null);

  // Invitación agencia aduanal
  const [invModal, setInvModal] = useState<{ viajeId: string; contenedor: string } | null>(null);
  const [invEmail, setInvEmail] = useState('');
  const [invAgencia, setInvAgencia] = useState('');
  const [invHoras, setInvHoras] = useState<DuracionHoras>(48);
  const [invLoading, setInvLoading] = useState(false);
  const [invError, setInvError] = useState('');
  const [invitaciones, setInvitaciones] = useState<Record<string, InvitacionData>>({});
  const [copied, setCopied] = useState(false);

  const loadTrips = async () => {
    const result = await getMyViajes();
    if (result.success && result.data) {
      setTrips(result.data);
      if (result.empresa) setEmpresa(result.empresa);
      if (result.uid) setClienteUid(result.uid);
      const entries = await Promise.all(
        result.data.map(async t => {
          const { data } = await getInvitacionActiva(t.id);
          return data ? [t.id, data] as const : null;
        })
      );
      const map: Record<string, InvitacionData> = {};
      entries.forEach(e => { if (e) map[e[0]] = e[1]; });
      setInvitaciones(map);
    }
    setIsLoadingTrips(false);
  };

  useEffect(() => {
    loadTrips();
    const interval = setInterval(loadTrips, 30000);
    return () => clearInterval(interval);
  }, []);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://morf-logistics.vercel.app';

  const handleOpenInvModal = (viajeId: string, contenedor: string) => {
    const existing = invitaciones[viajeId];
    setInvModal({ viajeId, contenedor });
    setInvEmail(existing?.emailDestino ?? '');
    setInvAgencia(existing?.nombreAgencia ?? '');
    setInvHoras(existing?.horas ?? 48);
    setInvError('');
  };

  const handleCreateInv = async () => {
    if (!invModal) return;
    if (!invEmail || !invAgencia) { setInvError('Completa todos los campos.'); return; }
    setInvLoading(true);
    setInvError('');
    const result = await createInvitacion(invModal.viajeId, invEmail, invAgencia, invHoras);
    if (result.success && result.expiresAt) {
      const { data } = await getInvitacionActiva(invModal.viajeId);
      if (data) setInvitaciones(prev => ({ ...prev, [invModal.viajeId]: data }));
    } else {
      setInvError(result.error ?? 'Error al generar el link.');
    }
    setInvLoading(false);
  };

  const handleRevokeInv = async (viajeId: string) => {
    const inv = invitaciones[viajeId];
    if (!inv) return;
    await revokeInvitacion(inv.id);
    setInvitaciones(prev => { const n = { ...prev }; delete n[viajeId]; return n; });
  };

  const handleCopyLink = (token: string) => {
    navigator.clipboard.writeText(`${baseUrl}/portal/${token}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatExpiry = (iso: string) => {
    const d = new Date(iso);
    const ms = d.getTime() - Date.now();
    if (ms <= 0) return 'Expirado';
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return h > 0 ? `${h}h ${m}m restantes` : `${m}m restantes`;
  };

  const { total: ahorroTotal, detalles } = calcularAhorros(trips, costoPorDia);
  const activeTrips = trips.filter(t => t.estatus !== 'Entregado' && t.estatus !== 'Cancelado');

  const handleCartaPorteSuccess = (tripId: string) => {
    setTrips(prev =>
      prev.map(t => t.id === tripId ? { ...t, estatus: 'Documentación Recibida', datosCartaPorte: true } : t)
    );
  };

  const handleGuardarCosto = () => {
    const val = parseFloat(inputCosto);
    if (!isNaN(val) && val > 0) setCostoPorDia(val);
    setShowConfig(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-20">

      {/* MODAL INVITACIÓN AGENCIA */}
      {invModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-purple-600" />
                <h2 className="font-bold text-slate-900">Invitar Agencia Aduanal</h2>
              </div>
              <button onClick={() => setInvModal(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              <p className="text-sm text-slate-500">
                Genera un link temporal de solo lectura para <span className="font-semibold text-slate-700">{invModal.contenedor}</span>.
                La agencia verá el estatus, GPS y datos de carta porte.
              </p>

              {invitaciones[invModal.viajeId] ? (
                /* Estado: invitación activa */
                <div className="space-y-3">
                  <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-purple-800">{invitaciones[invModal.viajeId].nombreAgencia}</span>
                      <span className="text-xs bg-purple-100 text-purple-600 px-2 py-0.5 rounded-full font-medium">
                        {formatExpiry(invitaciones[invModal.viajeId].expiresAt)}
                      </span>
                    </div>
                    <p className="text-xs text-purple-600">{invitaciones[invModal.viajeId].emailDestino}</p>
                  </div>

                  <button
                    onClick={() => handleCopyLink(invitaciones[invModal!.viajeId].token)}
                    className="w-full flex items-center justify-center gap-2 border border-slate-200 hover:border-purple-300 hover:bg-purple-50 text-slate-700 hover:text-purple-700 font-semibold py-2.5 px-4 rounded-xl transition-all text-sm"
                  >
                    {copied ? <><Check className="w-4 h-4 text-emerald-500" /> Copiado</> : <><Copy className="w-4 h-4" /> Copiar link de acceso</>}
                  </button>

                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-xs text-slate-400 mb-3">¿Quieres generar un nuevo link? Esto revocará el actual.</p>
                    <div className="space-y-3">
                      <input type="email" value={invEmail} onChange={e => setInvEmail(e.target.value)} placeholder="correo@agencia.com" className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400" />
                      <input type="text" value={invAgencia} onChange={e => setInvAgencia(e.target.value)} placeholder="Nombre de la agencia" className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400" />
                      <DuracionSelector value={invHoras} onChange={setInvHoras} />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button onClick={() => handleRevokeInv(invModal!.viajeId)} className="flex-1 py-2.5 px-4 text-sm font-semibold text-red-500 hover:bg-red-50 border border-red-200 rounded-xl transition-colors">
                      Revocar acceso
                    </button>
                    <button onClick={handleCreateInv} disabled={invLoading} className="flex-1 py-2.5 px-4 text-sm font-semibold bg-purple-600 hover:bg-purple-700 text-white rounded-xl transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
                      {invLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LinkIcon className="w-4 h-4" />}
                      Nuevo link
                    </button>
                  </div>
                </div>
              ) : (
                /* Estado: sin invitación */
                <div className="space-y-3">
                  <input type="email" value={invEmail} onChange={e => setInvEmail(e.target.value)} placeholder="correo@agencia.com" className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  <input type="text" value={invAgencia} onChange={e => setInvAgencia(e.target.value)} placeholder="Nombre de la agencia aduanal" className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  <DuracionSelector value={invHoras} onChange={setInvHoras} />
                  {invError && <p className="text-red-500 text-sm">{invError}</p>}
                  <button onClick={handleCreateInv} disabled={invLoading} className="w-full bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
                    {invLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Generando...</> : <><LinkIcon className="w-4 h-4" /> Generar link y enviar por email</>}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL TRACKING — pantalla completa */}
      {mapaModal && (
        <div className="fixed inset-0 z-50">
          <TrackingView
            trackingUrl={mapaModal.url}
            viajeId={mapaModal.id}
            origen={mapaModal.origen}
            destino={mapaModal.destino}
            progreso={mapaModal.progreso}
            eta={mapaModal.eta}
            onClose={() => setMapaModal(null)}
          />
        </div>
      )}

      {/* HEADER */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="text-purple-600 w-7 h-7" />
              Torre de Control <span className="font-light text-slate-400 hidden sm:inline">| Sentinel Intelligence</span>
            </h1>
            <div className="flex items-center gap-4">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-slate-900">{empresa || 'Mi Empresa'}</p>
                <p className="text-xs text-slate-500 font-mono">{clienteUid ? clienteUid.substring(0, 12) + '…' : '—'}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center border border-purple-200">
                <Building className="w-5 h-5 text-purple-600" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">

        {/* SECCIÓN 1: KPIs */}
        <section>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Viajes Completados (YTD)</p>
                  <h3 className="text-3xl font-bold text-slate-900">42 <span className="text-sm font-normal text-slate-400">Contenedores</span></h3>
                </div>
                <div className="p-3 bg-purple-50 rounded-xl text-purple-600">
                  <PackageCheck className="w-6 h-6" />
                </div>
              </div>
              <div className="mt-4 flex items-center text-sm text-emerald-600 font-medium">
                <TrendingDown className="w-4 h-4 mr-1 rotate-180" /> +15% vs mes anterior
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-teal-50 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
              <div className="flex justify-between items-start relative z-10">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">OTIF (On-Time Delivery)</p>
                  <h3 className="text-3xl font-bold text-teal-500">97.5%</h3>
                </div>
                <div className="p-3 bg-teal-50 rounded-xl text-teal-600">
                  <Clock className="w-6 h-6" />
                </div>
              </div>
              <div className="mt-4 text-sm text-slate-500">Nivel de Servicio A</div>
            </div>

            {/* WIDGET AHORROS — CONFIGURABLE */}
            <div className="bg-white rounded-2xl p-6 border border-emerald-200 shadow-sm hover:shadow-md transition-shadow relative">
              <div className="flex justify-between items-start">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-500 mb-1">Ahorro por Gestión Ágil</p>
                  <h3 className="text-2xl font-bold text-emerald-600 truncate">{formatMXN(ahorroTotal)}</h3>
                </div>
                <div className="flex items-start gap-2 ml-2 shrink-0">
                  <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                    <PiggyBank className="w-6 h-6" />
                  </div>
                  <button
                    onClick={() => setShowConfig(v => !v)}
                    className="p-2 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                    title="Configurar costo de demora"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showConfig && (
                <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center">
                    <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Costo demora / día</p>
                    <button onClick={() => setShowConfig(false)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">$</span>
                      <input
                        type="number"
                        value={inputCosto}
                        onChange={e => setInputCosto(e.target.value)}
                        className="w-full pl-7 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400"
                        placeholder="3500"
                      />
                    </div>
                    <button
                      onClick={handleGuardarCosto}
                      className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold px-4 rounded-lg transition-colors"
                    >
                      OK
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">MXN por día fuera de almacén.</p>
                  {detalles.length > 0 && (
                    <ul className="space-y-1 pt-1 border-t border-slate-200">
                      {detalles.map(d => (
                        <li key={d.id} className="flex justify-between text-[11px] text-slate-600">
                          <span>{d.id}</span>
                          <span className="text-emerald-600 font-semibold">{d.dias}d × {formatMXN(costoPorDia)} = {formatMXN(d.ahorro)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {!showConfig && (
                <div className="mt-4 text-sm text-slate-500 flex items-center gap-1">
                  {detalles.length > 0
                    ? <span>Basado en {detalles.length} viaje(s) entregado(s) a tiempo</span>
                    : <span className="text-slate-400 italic">Sin viajes entregados aún</span>
                  }
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Tiempo Promedio Ruta</p>
                  <h3 className="text-3xl font-bold text-slate-900">8.5 <span className="text-sm font-normal text-slate-400">Hrs</span></h3>
                </div>
                <div className="p-3 bg-blue-50 rounded-xl text-blue-600">
                  <Timer className="w-6 h-6" />
                </div>
              </div>
              <div className="mt-4 text-sm text-slate-500">Lázaro Cárdenas → Bajío</div>
            </div>

          </div>
        </section>

        {/* SECCIÓN 2: LIVE TRACKING & CHARTS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          <section className="lg:col-span-2 space-y-6">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Navigation className="w-5 h-5 text-purple-600" /> Operación en Tránsito
            </h2>

            <div className="space-y-4">
              {isLoadingTrips ? (
                <div className="flex flex-col gap-4">
                  {[1, 2].map(i => (
                    <div key={i} className="bg-white rounded-2xl border border-slate-200 p-6 animate-pulse">
                      <div className="h-4 bg-slate-200 rounded w-1/3 mb-4" />
                      <div className="h-3 bg-slate-100 rounded w-full mb-2" />
                      <div className="h-3 bg-slate-100 rounded w-2/3" />
                    </div>
                  ))}
                </div>
              ) : activeTrips.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400">
                  No hay viajes activos en este momento.
                </div>
              ) : null}
              {activeTrips.map((trip) => {
                const needsCartaPorte = !trip.datosCartaPorte;
                const diasLibres = diasLibresRestantes(trip);
                const urgency = getUrgencyColor(trip);

                return (
                  <div key={trip.id} className={`rounded-2xl overflow-hidden shadow-sm transition-all group ${urgency ? urgency.border : 'bg-white border border-slate-200 hover:shadow-md'}`}>
                    <div className="p-6">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
                        <div>
                          <div className="flex items-center gap-3 mb-1">
                            <span className="bg-slate-100 text-slate-700 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">{trip.id}</span>
                            <span className={`text-xs font-bold px-3 py-1 rounded-full ${trip.tipo === 'Full' ? 'bg-purple-100 text-purple-700' : 'bg-teal-100 text-teal-700'}`}>
                              {trip.tipo === 'Full' ? '🚛 FULL' : '🚚 SENCILLO'}
                            </span>
                          </div>
                          <h3 className="font-semibold text-slate-900 text-lg">{trip.contenedor}</h3>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-sm text-slate-500 mb-1">Llegada Estimada (ETA)</p>
                          <p className="font-bold text-slate-900">{trip.eta}</p>
                        </div>
                      </div>

                      {needsCartaPorte ? (
                        <div className="mt-6 border-t border-slate-100 pt-6">
                          <CartaPorteForm viajeId={trip.id} onSuccess={() => handleCartaPorteSuccess(trip.id)} />
                        </div>
                      ) : (
                        <>
                          <div className="relative mb-6">
                            <div className="flex justify-between text-sm font-medium text-slate-600 mb-2">
                              <span className="flex items-center gap-1"><MapPin className="w-4 h-4 text-slate-400" /> {trip.origen}</span>
                              <span className="flex items-center gap-1"><MapPin className="w-4 h-4 text-purple-600" /> {trip.destino}</span>
                            </div>
                            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-purple-500 to-teal-400 rounded-full relative transition-all duration-1000"
                                style={{ width: `${trip.progreso}%` }}
                              >
                                <div className="absolute right-0 top-0 bottom-0 w-4 bg-white/30 animate-pulse" />
                              </div>
                            </div>
                            <div className="flex justify-between items-center mt-2">
                              <p className="text-xs font-semibold text-purple-600">{trip.progreso}% Completado</p>
                              <p className="text-xs text-slate-500">{trip.estatus}</p>
                            </div>
                          </div>

                          <div className="flex flex-col gap-3 pt-4 border-t border-slate-100">
                            {/* T1 Semáforo — urgency label for accessibility (color alone is not enough) */}
                            {urgency && (
                              <div className={`flex items-center gap-2 text-sm font-semibold px-3 py-2 rounded-lg ${diasLibres !== null && diasLibres < 0 ? 'bg-red-100 text-red-700' : diasLibres !== null && diasLibres < 2 ? 'bg-red-50 text-red-600' : 'bg-yellow-50 text-amber-700'}`}>
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                {urgency.label}
                              </div>
                            )}
                          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                            {trip.alerta ? (
                              <div className="flex items-center gap-2 text-amber-600 text-sm font-medium bg-amber-50 px-3 py-1.5 rounded-lg w-full sm:w-auto">
                                <AlertCircle className="w-4 h-4" /> {trip.alerta}
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium bg-emerald-50 px-3 py-1.5 rounded-lg w-full sm:w-auto">
                                <CheckCircle2 className="w-4 h-4" /> Ruta sin contratiempos
                              </div>
                            )}
                            <div className="flex gap-2 w-full sm:w-auto">
                              <button
                                onClick={() => handleOpenInvModal(trip.id, trip.contenedor ?? trip.id)}
                                className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 text-sm font-semibold py-2 px-4 rounded-lg transition-colors border ${
                                  invitaciones[trip.id]
                                    ? 'bg-purple-50 border-purple-200 text-purple-700 hover:bg-purple-100'
                                    : 'bg-white border-slate-200 text-slate-600 hover:border-purple-300 hover:text-purple-700 hover:bg-purple-50'
                                }`}
                              >
                                <Users className="w-4 h-4" />
                                {invitaciones[trip.id] ? 'Agencia activa' : 'Agencia aduanal'}
                              </button>
                              {trip.cuentaEspejoUrl ? (
                                <button
                                  onClick={() => setMapaModal({
                                    id: trip.id,
                                    url: trip.cuentaEspejoUrl ?? null,
                                    origen: trip.origen,
                                    destino: trip.destino,
                                    progreso: trip.progreso,
                                    eta: trip.eta,
                                  })}
                                  className="flex-1 sm:flex-none bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-semibold py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                                >
                                  <Map className="w-4 h-4" /> Rastreo
                                </button>
                              ) : (
                                <button disabled className="flex-1 sm:flex-none bg-slate-100 text-slate-400 text-sm font-semibold py-2 px-4 rounded-lg cursor-not-allowed flex items-center justify-center gap-1.5">
                                  <Satellite className="w-4 h-4" /> GPS
                                </button>
                              )}
                            </div>
                          </div>
                          </div>

                          {/* T3 Bóveda de Documentos */}
                          {(trip.cartaPorteUrl || trip.datosCartaPorte?.facturaFileName) && (
                            <div className="mt-4 pt-4 border-t border-slate-100">
                              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5">Documentación</p>
                              <div className="flex flex-wrap gap-2">
                                {trip.cartaPorteUrl && (
                                  <a
                                    href={trip.cartaPorteUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 border border-purple-200 text-purple-700 rounded-lg text-xs font-semibold hover:bg-purple-100 transition-colors"
                                  >
                                    <FileText className="w-3.5 h-3.5" /> Carta Porte
                                  </a>
                                )}
                                {trip.datosCartaPorte?.facturaFileName && (
                                  <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-600 rounded-lg text-xs font-semibold">
                                    <FileText className="w-3.5 h-3.5" /> {trip.datosCartaPorte.facturaFileName}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-6">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-teal-500 rotate-180" /> Crecimiento Operativo
            </h2>
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-full">
              <div className="mb-6">
                <p className="text-sm text-slate-500">Volumen gestionado (Contenedores/Mes)</p>
                <h3 className="text-2xl font-bold text-slate-900">192 YTD</h3>
              </div>
              <div className="w-full h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyVolume} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorContenedores" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '4 4' }}
                    />
                    <Area type="monotone" dataKey="contenedores" stroke="#7C3AED" strokeWidth={3} fillOpacity={1} fill="url(#colorContenedores)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>
        </div>

        {/* SECCIÓN 3: HISTORIAL — viajes reales con estatus Entregado */}
        <section className="pt-4">
          {(() => {
            const historialViajes = trips.filter(t => t.estatus === 'Entregado');
            return (
              <>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-slate-600" /> Historial y Documentación
                  </h2>
                  <span className="text-slate-400 text-sm">{historialViajes.length} viaje{historialViajes.length !== 1 ? 's' : ''} entregado{historialViajes.length !== 1 ? 's' : ''}</span>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  {historialViajes.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-sm">
                      Aún no hay viajes entregados. Aparecerán aquí una vez completados.
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200">
                              <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Viaje / Entrega</th>
                              <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Ruta</th>
                              <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Estatus</th>
                              <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Ahorro</th>
                              <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Documentos</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {historialViajes.map((trip) => {
                              const detalle = detalles.find(d => d.id === trip.id);
                              const ahorro = detalle ? detalle.ahorro : 0;
                              return (
                                <tr key={trip.id} className="hover:bg-slate-50/50 transition-colors group">
                                  <td className="py-4 px-6">
                                    <p className="font-semibold text-slate-900">{trip.id}</p>
                                    <p className="text-sm text-slate-500">{formatFecha(trip.fechaSalidaReal ?? trip.createdAt)}</p>
                                  </td>
                                  <td className="py-4 px-6">
                                    <p className="text-sm text-slate-700 font-medium">{trip.origen} → {trip.destino}</p>
                                    <p className="text-xs text-slate-400 mt-0.5">{trip.tipo} · {trip.contenedor}</p>
                                  </td>
                                  <td className="py-4 px-6">
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700">
                                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                      Entregado
                                    </span>
                                  </td>
                                  <td className="py-4 px-6">
                                    {ahorro > 0 ? (
                                      <span className="text-emerald-600 font-semibold text-sm">{formatMXN(ahorro)}</span>
                                    ) : (
                                      <span className="text-slate-400 text-sm">—</span>
                                    )}
                                  </td>
                                  <td className="py-4 px-6">
                                    <div className="flex justify-end gap-2 opacity-80 group-hover:opacity-100 transition-opacity">
                                      {trip.cartaPorteUrl ? (
                                        <a
                                          href={trip.cartaPorteUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 border border-purple-200 text-purple-700 rounded-lg text-xs font-semibold hover:bg-purple-100 transition-colors"
                                        >
                                          <FileText className="w-3.5 h-3.5" /> Carta Porte
                                        </a>
                                      ) : (
                                        <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-300 rounded-lg text-xs font-semibold cursor-not-allowed">
                                          <FileText className="w-3.5 h-3.5" /> Carta Porte
                                        </span>
                                      )}
                                      {trip.podUrl ? (
                                        <a
                                          href={trip.podUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-50 border border-teal-200 text-teal-700 rounded-lg text-xs font-semibold hover:bg-teal-100 transition-colors"
                                        >
                                          <Download className="w-3.5 h-3.5" /> POD
                                        </a>
                                      ) : (
                                        <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-300 rounded-lg text-xs font-semibold cursor-not-allowed">
                                          <Download className="w-3.5 h-3.5" /> POD
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      <div className="py-4 px-6 border-t border-slate-100 bg-slate-50 text-sm text-slate-500">
                        Mostrando {historialViajes.length} viaje{historialViajes.length !== 1 ? 's' : ''} completado{historialViajes.length !== 1 ? 's' : ''}
                      </div>
                    </>
                  )}
                </div>
              </>
            );
          })()}
        </section>

      </main>
    </div>
  );
}
