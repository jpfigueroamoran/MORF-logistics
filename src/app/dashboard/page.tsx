"use client";

import React, { useState, useEffect } from 'react';
import {
  PackageCheck, MapPin, Navigation, FileText, Download, CheckCircle2,
  AlertCircle, BarChart3, Truck, Building,
  Settings, X, PiggyBank, Map, Satellite,
  Users, Copy, Check, Link as LinkIcon, Loader2, Activity, CalendarCheck, Pencil,
} from 'lucide-react';
import TrackingView from '@/components/TrackingView';
import CartaPorteForm from '@/components/CartaPorteForm';
import { Toast, useToast } from '@/components/Toast';
import { getMyViajes, submitNPS, confirmarRecepcion, type Viaje } from '@/app/actions/operations';
import type { CartaPorteData } from '@/app/actions/cartaPorte';
import {
  createInvitacion, getInvitacionActiva, revokeInvitacion,
  type DuracionHoras, type InvitacionData,
} from '@/app/actions/invitaciones';

// ═══════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════

function formatFecha(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatMXN(n: number) {
  return n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
}

function formatDuracion(minutos: number | null | undefined): string {
  if (!minutos || minutos <= 0) return '—';
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function calcularAhorros(viajes: Viaje[], costoPorDia: number): { total: number; detalles: { id: string; dias: number; ahorro: number }[] } {
  const detalles: { id: string; dias: number; ahorro: number }[] = [];
  for (const t of viajes) {
    if (t.estatus !== 'Entregado') continue;
    const fechaVenc = t.datosCartaPorte?.fechaVencimientoDiasLibres;
    const fechaSalida = t.fechaSalidaReal;
    if (!fechaVenc || !fechaSalida) continue;
    const diffMs = new Date(fechaVenc).getTime() - new Date(fechaSalida).getTime();
    const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (dias > 0) detalles.push({ id: t.id, dias, ahorro: dias * costoPorDia });
  }
  return { total: detalles.reduce((s, d) => s + d.ahorro, 0), detalles };
}

function diasLibresRestantes(viaje: Viaje): number | null {
  const fecha = viaje.datosCartaPorte?.fechaVencimientoDiasLibres;
  if (!fecha) return null;
  return Math.ceil((new Date(fecha).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function getUrgencyColor(viaje: Viaje): { border: string; label: string } | null {
  const fecha = viaje.datosCartaPorte?.fechaVencimientoDiasLibres;
  if (!fecha) return null;
  const hoursLeft = (new Date(fecha).getTime() - Date.now()) / (1000 * 60 * 60);
  if (hoursLeft < 0)
    return { border: 'border-2 border-red-500 animate-pulse bg-red-50', label: 'Días libres vencidos — riesgo de demurrage' };
  if (hoursLeft < 48)
    return { border: 'border-2 border-red-500 animate-pulse bg-red-50', label: `Vence en ${Math.ceil(hoursLeft)}h — retira urgente` };
  if (hoursLeft < 96)
    return { border: 'border-2 border-yellow-400 bg-yellow-50', label: `Vence en ${Math.ceil(hoursLeft / 24)} días — planifica retiro` };
  return null;
}

// ═══════════════════════════════════════════
// SUB-COMPONENTES
// ═══════════════════════════════════════════

function KpiSkeleton() {
  return <div className="h-9 w-24 bg-slate-200 rounded animate-pulse" />;
}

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

// ═══════════════════════════════════════════
// COMPONENTE PRINCIPAL
// ═══════════════════════════════════════════

export default function DashboardPage() {
  const [trips, setTrips] = useState<Viaje[]>([]);
  const [empresa, setEmpresa] = useState<string>('');
  const [clienteUid, setClienteUid] = useState<string>('');
  const [isLoadingTrips, setIsLoadingTrips] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [costoPorDia, setCostoPorDia] = useState(3500);
  const [inputCosto, setInputCosto] = useState('3500');
  const [showConfig, setShowConfig] = useState(false);
  const [mapaModal, setMapaModal] = useState<{
    id: string; url: string | null; origen: string; destino: string; progreso: number; eta: string;
  } | null>(null);

  const [invModal, setInvModal] = useState<{ viajeId: string; contenedor: string } | null>(null);
  const [invEmail, setInvEmail] = useState('');
  const [invAgencia, setInvAgencia] = useState('');
  const [invHoras, setInvHoras] = useState<DuracionHoras>(48);
  const [invLoading, setInvLoading] = useState(false);
  const [invError, setInvError] = useState('');
  const [invitaciones, setInvitaciones] = useState<Record<string, InvitacionData>>({});
  const [copied, setCopied] = useState(false);

  const { toast, showToast, dismissToast } = useToast();

  // Edición de instrucciones de embarque
  const [editingCartaPorteId, setEditingCartaPorteId] = useState<string | null>(null);

  // Confirmación de recepción
  const [firmaModal, setFirmaModal] = useState<string | null>(null); // viajeId
  const [firmaReceptor, setFirmaReceptor] = useState('');
  const [isConfirmandoFirma, setIsConfirmandoFirma] = useState(false);

  // NPS post-entrega
  const [npsViajeId, setNpsViajeId] = useState<string | null>(null);
  const [npsCalificacion, setNpsCalificacion] = useState(0);
  const [npsComentario, setNpsComentario] = useState('');
  const [isSubmittingNPS, setIsSubmittingNPS] = useState(false);
  const [npsEnviados, setNpsEnviados] = useState<Set<string>>(new Set());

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
    setLastUpdated(new Date());
  };

  useEffect(() => {
    loadTrips();
    const interval = setInterval(loadTrips, 30000);
    return () => clearInterval(interval);
  }, []);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://morf-logistics.vercel.app';

  // Valores derivados
  const historialViajes = trips.filter(t => t.estatus === 'Entregado');
  const activeTrips = trips.filter(t => t.estatus !== 'Entregado' && t.estatus !== 'Cancelado');
  const enTransitoCount = trips.filter(t => t.estatus === 'Iniciando Ruta').length;
  const { total: ahorroTotal, detalles } = calcularAhorros(trips, costoPorDia);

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
      showToast('Link de acceso generado y enviado por correo.');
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
    showToast('Acceso de agencia revocado.');
  };

  const handleCopyLink = (token: string) => {
    navigator.clipboard.writeText(`${baseUrl}/portal/${token}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatExpiry = (iso: string) => {
    const ms = new Date(iso).getTime() - Date.now();
    if (ms <= 0) return 'Expirado';
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return h > 0 ? `${h}h ${m}m restantes` : `${m}m restantes`;
  };

  const handleSubmitNPS = async () => {
    if (!npsViajeId || npsCalificacion === 0) return;
    setIsSubmittingNPS(true);
    const result = await submitNPS(npsViajeId, npsCalificacion, npsComentario.trim() || undefined);
    if (result.success) {
      setNpsEnviados(prev => new Set([...prev, npsViajeId]));
      setTrips(prev => prev.map(t =>
        t.id === npsViajeId ? { ...t, calificacionCliente: npsCalificacion, comentarioCliente: npsComentario.trim() || null } : t
      ));
      showToast('¡Gracias por tu calificación!', 'success');
      setNpsViajeId(null);
      setNpsCalificacion(0);
      setNpsComentario('');
    } else {
      showToast(result.error ?? 'Error al enviar calificación', 'error');
    }
    setIsSubmittingNPS(false);
  };

  const handleCartaPorteSuccess = (tripId: string, wasEdit = false) => {
    setEditingCartaPorteId(null);
    loadTrips(); // recarga para obtener datos actualizados del servidor
    showToast(wasEdit ? 'Instrucciones actualizadas correctamente.' : 'Instrucciones de embarque enviadas. MORF Logistics ha sido notificado.', 'success');
  };

  const handleGuardarCosto = () => {
    const val = parseFloat(inputCosto);
    if (!isNaN(val) && val > 0) setCostoPorDia(val);
    setShowConfig(false);
  };

  const handleConfirmarRecepcion = async () => {
    if (!firmaModal || !firmaReceptor.trim()) return;
    setIsConfirmandoFirma(true);
    const result = await confirmarRecepcion(firmaModal, firmaReceptor.trim());
    setIsConfirmandoFirma(false);
    if (result.success) {
      setTrips(prev => prev.map(t =>
        t.id === firmaModal
          ? { ...t, firmaEntrega: { receptor: firmaReceptor.trim(), timestamp: new Date().toISOString(), confirmadoPorCliente: true } }
          : t
      ));
      showToast('Recepción confirmada. MORF Logistics ha sido notificado.', 'success');
      setFirmaModal(null);
      setFirmaReceptor('');
    } else {
      showToast(result.error ?? 'Error al confirmar recepción.', 'error');
    }
  };

  // Viajes entregados sin firma, para el widget
  const entregadosSinFirma = historialViajes.filter(t => !t.firmaEntrega?.confirmadoPorCliente);

  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-20">

      {toast && <Toast message={toast.message} type={toast.type} onDismiss={dismissToast} />}

      {/* MODAL: CONFIRMAR RECEPCIÓN */}
      {firmaModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-500 to-teal-500 p-6">
              <CheckCircle2 className="w-10 h-10 text-white mb-2" />
              <h2 className="font-bold text-xl text-white">Confirmar Recepción</h2>
              <p className="text-emerald-100 text-sm mt-1">Viaje <span className="font-mono font-bold">{firmaModal}</span></p>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-slate-600 text-sm">Ingresa el nombre completo de la persona que recibió la mercancía en destino.</p>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1.5">Nombre del receptor *</label>
                <input
                  type="text"
                  value={firmaReceptor}
                  onChange={e => setFirmaReceptor(e.target.value)}
                  placeholder="Ej. María López García"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  autoFocus
                />
              </div>
              <p className="text-xs text-slate-400">Al confirmar, se registra un acuse de recepción con fecha y hora. Este dato queda en el expediente del viaje.</p>
              <div className="flex gap-3">
                <button onClick={() => { setFirmaModal(null); setFirmaReceptor(''); }}
                  className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors text-sm">
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmarRecepcion}
                  disabled={isConfirmandoFirma || !firmaReceptor.trim()}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm">
                  {isConfirmandoFirma ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
              </p>

              {invitaciones[invModal.viajeId] ? (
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
                    {copied ? <><Check className="w-4 h-4 text-emerald-500" /> Copiado</> : <><Copy className="w-4 h-4" /> Copiar link</>}
                  </button>

                  <div className="pt-2 border-t border-slate-100 space-y-3">
                    <p className="text-xs text-slate-400">¿Generar nuevo link? Esto revocará el actual.</p>
                    <input type="email" value={invEmail} onChange={e => setInvEmail(e.target.value)} placeholder="correo@agencia.com" className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400" />
                    <input type="text" value={invAgencia} onChange={e => setInvAgencia(e.target.value)} placeholder="Nombre de la agencia" className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400" />
                    <DuracionSelector value={invHoras} onChange={setInvHoras} />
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
                <div className="space-y-3">
                  <input type="email" value={invEmail} onChange={e => setInvEmail(e.target.value)} placeholder="correo@agencia.com" className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  <input type="text" value={invAgencia} onChange={e => setInvAgencia(e.target.value)} placeholder="Nombre de la agencia aduanal" className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  <DuracionSelector value={invHoras} onChange={setInvHoras} />
                  {invError && <p className="text-red-500 text-sm">{invError}</p>}
                  <button onClick={handleCreateInv} disabled={invLoading} className="w-full bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
                    {invLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Generando...</> : <><LinkIcon className="w-4 h-4" /> Generar link</>}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL TRACKING */}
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
                <p className="text-xs text-slate-400">
                  {lastUpdated
                    ? `Sincronizado ${lastUpdated.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                    : 'Sincronizando...'}
                </p>
              </div>
              <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center border border-purple-200">
                <Building className="w-5 h-5 text-purple-600" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">

        {/* SECCIÓN 1: KPIs — datos reales */}
        <section>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

            {/* Viajes Completados */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Viajes Completados</p>
                  {isLoadingTrips ? <KpiSkeleton /> : (
                    <h3 className="text-3xl font-bold text-slate-900">
                      {historialViajes.length} <span className="text-sm font-normal text-slate-400">Entregados</span>
                    </h3>
                  )}
                </div>
                <div className="p-3 bg-purple-50 rounded-xl text-purple-600">
                  <PackageCheck className="w-6 h-6" />
                </div>
              </div>
              <div className="mt-4 text-sm text-slate-500">
                {isLoadingTrips ? <div className="h-4 w-32 bg-slate-100 rounded animate-pulse" /> :
                  trips.length > 0
                    ? `${Math.round((historialViajes.length / trips.length) * 100)}% del total de embarques`
                    : 'Sin embarques registrados'
                }
              </div>
            </div>

            {/* En Tránsito Ahora */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-teal-50 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
              <div className="flex justify-between items-start relative z-10">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">En Tránsito Ahora</p>
                  {isLoadingTrips ? <KpiSkeleton /> : (
                    <h3 className="text-3xl font-bold text-teal-500">
                      {enTransitoCount} <span className="text-sm font-normal text-slate-400">unidades</span>
                    </h3>
                  )}
                </div>
                <div className="p-3 bg-teal-50 rounded-xl text-teal-600">
                  <Truck className="w-6 h-6" />
                </div>
              </div>
              <div className="mt-4 text-sm text-slate-500 relative z-10">
                {isLoadingTrips ? <div className="h-4 w-32 bg-slate-100 rounded animate-pulse" /> :
                  activeTrips.length > 0 ? `${activeTrips.length} operaciones activas` : 'Sin operaciones en curso'
                }
              </div>
            </div>

            {/* Ahorro por Gestión Ágil — dato real */}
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
                    <button onClick={handleGuardarCosto} className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold px-4 rounded-lg transition-colors">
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

            {/* Total de Embarques */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Total de Embarques</p>
                  {isLoadingTrips ? <KpiSkeleton /> : (
                    <h3 className="text-3xl font-bold text-slate-900">
                      {trips.length} <span className="text-sm font-normal text-slate-400">totales</span>
                    </h3>
                  )}
                </div>
                <div className="p-3 bg-blue-50 rounded-xl text-blue-600">
                  <BarChart3 className="w-6 h-6" />
                </div>
              </div>
              <div className="mt-4 text-sm text-slate-500">
                {isLoadingTrips ? <div className="h-4 w-32 bg-slate-100 rounded animate-pulse" /> :
                  trips.length === 0
                    ? 'Sin historial de embarques'
                    : `${activeTrips.length} activos · ${historialViajes.length} completados`
                }
              </div>
            </div>

          </div>
        </section>

        {/* SECCIÓN 2: LIVE TRACKING + RESUMEN OPERATIVO */}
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
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                  <Truck className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                  <p className="text-slate-400 font-medium">No hay viajes activos en este momento.</p>
                  <p className="text-slate-300 text-sm mt-1">Tus embarques activos aparecerán aquí.</p>
                </div>
              ) : null}

              {activeTrips.map((trip) => {
                const needsCartaPorte = !trip.datosCartaPorte;
                const isCitaRegistrada = trip.estatus === 'Cita Registrada';
                const diasLibres = diasLibresRestantes(trip);
                const urgency = getUrgencyColor(trip);

                return (
                  <div key={trip.id} className={`rounded-2xl overflow-hidden shadow-sm transition-all group ${urgency ? urgency.border : 'bg-white border border-slate-200 hover:shadow-md'}`}>
                    <div className="p-6">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
                        <div>
                          <div className="flex items-center gap-3 mb-1">
                            <span className="bg-slate-100 text-slate-700 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">{trip.id}</span>
                            <span className={`text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5 ${trip.tipo === 'Full' ? 'bg-purple-100 text-purple-700' : 'bg-teal-100 text-teal-700'}`}>
                              <Truck className="w-3 h-3" />
                              {trip.tipo === 'Full' ? 'FULL' : 'SENCILLO'}
                            </span>
                            {isCitaRegistrada && (
                              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-teal-100 text-teal-700 flex items-center gap-1">
                                <CalendarCheck className="w-3 h-3" /> Cita Registrada
                              </span>
                            )}
                          </div>
                          <h3 className="font-semibold text-slate-900 text-lg">{trip.contenedor}</h3>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-sm text-slate-500 mb-1">Llegada Estimada (ETA)</p>
                          <p className="font-bold text-slate-900">{trip.eta}</p>
                        </div>
                      </div>

                      {/* Documentación pendiente — show CartaPorteForm */}
                      {needsCartaPorte ? (
                        <div className="mt-6 border-t border-slate-100 pt-6">
                          <CartaPorteForm viajeId={trip.id} onSuccess={() => handleCartaPorteSuccess(trip.id, false)} />
                        </div>
                      ) : editingCartaPorteId === trip.id ? (
                        <div className="mt-6 border-t border-slate-100 pt-6">
                          <CartaPorteForm
                            viajeId={trip.id}
                            initialData={trip.datosCartaPorte as CartaPorteData}
                            onSuccess={() => handleCartaPorteSuccess(trip.id, true)}
                          />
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
                            {urgency && (
                              <div className={`flex items-center gap-2 text-sm font-semibold px-3 py-2 rounded-lg ${diasLibres !== null && diasLibres < 0 ? 'bg-red-100 text-red-700' : diasLibres !== null && diasLibres < 2 ? 'bg-red-50 text-red-600' : 'bg-yellow-50 text-amber-700'}`}>
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                {urgency.label}
                              </div>
                            )}
                            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                              {/* Unidad y chofer — visible cuando está en tránsito */}
                              {trip.unidad && (
                                <div className="flex flex-wrap gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 w-full">
                                  <span className="flex items-center gap-1 font-semibold text-slate-700">
                                    <Truck className="w-3 h-3 text-purple-500" /> {trip.unidad.placa}
                                  </span>
                                  {trip.unidad.tipoUnidad && <span className="text-slate-400">· {trip.unidad.tipoUnidad}</span>}
                                  {trip.unidad.nombreChofer && <span className="text-slate-500">· Chofer: <span className="font-medium">{trip.unidad.nombreChofer}</span></span>}
                                </div>
                              )}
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
                                      id: trip.id, url: trip.cuentaEspejoUrl ?? null,
                                      origen: trip.origen, destino: trip.destino,
                                      progreso: trip.progreso, eta: trip.eta,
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

                          {/* Instrucciones enviadas + botón editar */}
                          {trip.datosCartaPorte && (
                            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                              <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Instrucciones enviadas
                                {trip.datosCartaPorte._version > 1 && (
                                  <span className="text-emerald-400 font-normal">· v{trip.datosCartaPorte._version}</span>
                                )}
                              </div>
                              {!['Cargado','Camino a Recinto Fiscal','Liberado','Iniciando Ruta','Entregado','Cancelado'].includes(trip.estatus) && (
                                <button
                                  onClick={() => setEditingCartaPorteId(trip.id)}
                                  className="flex items-center gap-1 text-xs font-semibold text-purple-600 hover:text-purple-800 transition-colors"
                                >
                                  <Pencil className="w-3 h-3" /> Editar instrucciones
                                </button>
                              )}
                            </div>
                          )}

                          {(trip.cartaPorteUrl || trip.datosCartaPorte?.facturaFileName) && (
                            <div className="mt-4 pt-4 border-t border-slate-100">
                              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5">Documentación</p>
                              <div className="flex flex-wrap gap-2">
                                {trip.cartaPorteUrl && (
                                  <a href={trip.cartaPorteUrl} target="_blank" rel="noopener noreferrer"
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 border border-purple-200 text-purple-700 rounded-lg text-xs font-semibold hover:bg-purple-100 transition-colors">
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

          {/* Resumen Operativo — reemplaza chart falso */}
          <section className="space-y-6">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Activity className="w-5 h-5 text-purple-500" /> Resumen Operativo
            </h2>
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              {isLoadingTrips ? (
                <div className="space-y-4 animate-pulse">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="flex justify-between py-3 border-b border-slate-50 last:border-0">
                      <div className="h-4 w-24 bg-slate-100 rounded" />
                      <div className="h-6 w-8 bg-slate-100 rounded" />
                    </div>
                  ))}
                </div>
              ) : trips.length === 0 ? (
                <div className="py-8 text-center">
                  <BarChart3 className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                  <p className="text-sm text-slate-400">Aquí verás el resumen cuando tengas embarques activos.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-50">
                  {[
                    { label: 'Iniciando Ruta', count: enTransitoCount, dot: 'bg-purple-500 animate-pulse', text: 'text-purple-700 font-bold' },
                    { label: 'En Puerto / Pre-Despacho', count: activeTrips.filter(t => t.estatus !== 'Iniciando Ruta').length, dot: 'bg-slate-400', text: 'text-slate-700 font-semibold' },
                    { label: 'Entregados', count: historialViajes.length, dot: 'bg-emerald-500', text: 'text-emerald-700 font-semibold' },
                    { label: 'Total', count: trips.length, dot: 'bg-slate-700', text: 'text-slate-900 font-bold' },
                  ].map(item => (
                    <div key={item.label} className="flex items-center justify-between py-3">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dot}`} />
                        <span className="text-sm text-slate-600">{item.label}</span>
                      </div>
                      <span className={`text-xl ${item.text}`}>{item.count}</span>
                    </div>
                  ))}
                </div>
              )}

              {!isLoadingTrips && trips.length > 0 && historialViajes.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                    <span>Tasa de completitud</span>
                    <span className="font-semibold text-slate-600">
                      {Math.round((historialViajes.length / trips.length) * 100)}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 to-emerald-400 rounded-full transition-all"
                      style={{ width: `${Math.round((historialViajes.length / trips.length) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* WIDGET NPS — viajes recientes sin calificar */}
        {(() => {
          const sinCalificar = historialViajes.filter(t =>
            t.calificacionCliente === null || t.calificacionCliente === undefined
          ).filter(t => !npsEnviados.has(t.id)).slice(0, 3);
          if (sinCalificar.length === 0) return null;
          return (
            <section>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-4">
                ★ Califica tu Servicio
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sinCalificar.map(trip => (
                  <div key={trip.id} className="bg-white rounded-2xl border border-amber-200 shadow-sm p-5 space-y-3">
                    <div>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Viaje completado</p>
                      <p className="font-semibold text-slate-900">{trip.contenedor}</p>
                      <p className="text-xs text-slate-500">{trip.origen} → {trip.destino}</p>
                    </div>
                    {npsViajeId === trip.id ? (
                      <div className="space-y-3">
                        {/* Estrellas */}
                        <div className="flex gap-1 justify-center">
                          {[1,2,3,4,5].map(n => (
                            <button
                              key={n}
                              onClick={() => setNpsCalificacion(n)}
                              className={`text-2xl transition-transform hover:scale-110 ${n <= npsCalificacion ? 'text-amber-400' : 'text-slate-200'}`}
                            >★</button>
                          ))}
                        </div>
                        <textarea
                          value={npsComentario}
                          onChange={e => setNpsComentario(e.target.value)}
                          placeholder="Comentario opcional..."
                          rows={2}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
                        />
                        <div className="flex gap-2">
                          <button onClick={() => setNpsViajeId(null)} className="flex-1 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50">
                            Cancelar
                          </button>
                          <button
                            onClick={handleSubmitNPS}
                            disabled={isSubmittingNPS || npsCalificacion === 0}
                            className="flex-1 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white rounded-lg disabled:opacity-40 transition-colors flex items-center justify-center gap-1"
                          >
                            {isSubmittingNPS ? <Loader2 className="w-3 h-3 animate-spin" /> : '★'} Enviar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setNpsViajeId(trip.id); setNpsCalificacion(0); setNpsComentario(''); }}
                        className="w-full py-2 text-sm font-semibold bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-xl transition-colors"
                      >
                        Calificar este servicio
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        })()}

        {/* WIDGET: CONFIRMAR RECEPCIÓN */}
        {entregadosSinFirma.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-4">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" /> Confirmar Recepción
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {entregadosSinFirma.slice(0, 3).map(trip => (
                <div key={trip.id} className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-5 space-y-3">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Pendiente de confirmación</p>
                    <p className="font-semibold text-slate-900">{trip.contenedor}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{trip.origen} → {trip.destino}</p>
                  </div>
                  <p className="text-xs text-slate-500">La mercancía fue marcada como entregada. Por favor confirma quién la recibió en destino.</p>
                  <button
                    onClick={() => { setFirmaModal(trip.id); setFirmaReceptor(''); }}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Confirmar recepción
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* SECCIÓN 3: HISTORIAL */}
        <section className="pt-4">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-slate-600" /> Historial y Documentación
            </h2>
            <span className="text-slate-400 text-sm">
              {historialViajes.length} viaje{historialViajes.length !== 1 ? 's' : ''} entregado{historialViajes.length !== 1 ? 's' : ''}
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {historialViajes.length === 0 ? (
              <div className="py-12 text-center">
                <CheckCircle2 className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                <p className="text-slate-400 text-sm font-medium">Aún no hay viajes entregados.</p>
                <p className="text-slate-300 text-xs mt-1">Aparecerán aquí una vez completados.</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Viaje / Entrega</th>
                        <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Ruta</th>
                        <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">ETA</th>
                        <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Duración</th>
                        <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Ahorro</th>
                        <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Documentos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {historialViajes.map((trip) => {
                        const detalle = detalles.find(d => d.id === trip.id);
                        return (
                          <tr key={trip.id} className="hover:bg-slate-50/50 transition-colors group">
                            <td className="py-4 px-6">
                              <p className="font-semibold text-slate-900">{trip.id}</p>
                              <p className="text-sm text-slate-500">{formatFecha(trip.fechaSalidaReal ?? trip.createdAt)}</p>
                              {trip.unidad?.placa && (
                                <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                                  <Truck className="w-3 h-3" /> {trip.unidad.placa}
                                  {trip.unidad.nombreChofer && ` · ${trip.unidad.nombreChofer}`}
                                </p>
                              )}
                            </td>
                            <td className="py-4 px-6">
                              <p className="text-sm text-slate-700 font-medium">{trip.origen} → {trip.destino}</p>
                              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                                <Truck className="w-3 h-3" />
                                {trip.tipo} · {trip.contenedor}
                              </p>
                            </td>
                            <td className="py-4 px-6">
                              {trip.cumplioETA !== null && trip.cumplioETA !== undefined ? (
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${trip.cumplioETA ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                                  {trip.cumplioETA ? '✓ A tiempo' : '✗ Tarde'}
                                </span>
                              ) : (
                                <span className="text-slate-300 text-xs">—</span>
                              )}
                            </td>
                            <td className="py-4 px-6">
                              <span className="text-sm font-medium text-slate-600">{formatDuracion(trip.duracionRealMinutos)}</span>
                            </td>
                            <td className="py-4 px-6">
                              {detalle && detalle.ahorro > 0 ? (
                                <span className="text-emerald-600 font-semibold text-sm">{formatMXN(detalle.ahorro)}</span>
                              ) : (
                                <span className="text-slate-400 text-sm">—</span>
                              )}
                            </td>
                            <td className="py-4 px-6">
                              <div className="flex justify-end gap-2 opacity-80 group-hover:opacity-100 transition-opacity">
                                {trip.cartaPorteUrl ? (
                                  <a href={trip.cartaPorteUrl} target="_blank" rel="noopener noreferrer"
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 border border-purple-200 text-purple-700 rounded-lg text-xs font-semibold hover:bg-purple-100 transition-colors">
                                    <FileText className="w-3.5 h-3.5" /> Carta Porte
                                  </a>
                                ) : (
                                  <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-300 rounded-lg text-xs font-semibold cursor-not-allowed">
                                    <FileText className="w-3.5 h-3.5" /> Carta Porte
                                  </span>
                                )}
                                {trip.podUrl ? (
                                  <a href={trip.podUrl} target="_blank" rel="noopener noreferrer"
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-50 border border-teal-200 text-teal-700 rounded-lg text-xs font-semibold hover:bg-teal-100 transition-colors">
                                    <Download className="w-3.5 h-3.5" /> POD
                                  </a>
                                ) : (
                                  <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-300 rounded-lg text-xs font-semibold cursor-not-allowed">
                                    <Download className="w-3.5 h-3.5" /> POD
                                  </span>
                                )}
                                {(trip.podFotos ?? []).length > 0 && (
                                  <span className="flex items-center gap-1 px-3 py-1.5 bg-teal-50 border border-teal-200 text-teal-600 rounded-lg text-xs font-semibold">
                                    <Download className="w-3.5 h-3.5" /> {(trip.podFotos ?? []).length} foto{(trip.podFotos ?? []).length !== 1 ? 's' : ''}
                                  </span>
                                )}
                                {trip.seguro && (
                                  <span className="flex items-center gap-1 px-3 py-1.5 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-lg text-xs font-semibold" title={`${trip.seguro.aseguradora} · ${trip.seguro.numeroPoliza}`}>
                                    <FileText className="w-3.5 h-3.5" /> Seguro
                                  </span>
                                )}
                                {trip.calificacionCliente && (
                                  <span className="flex items-center gap-0.5 px-2 py-1.5 bg-amber-50 border border-amber-200 text-amber-600 rounded-lg text-xs font-bold">
                                    {'★'.repeat(trip.calificacionCliente)}
                                  </span>
                                )}
                                {trip.firmaEntrega?.confirmadoPorCliente ? (
                                  <span className="flex items-center gap-1 px-2 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs font-bold" title={`Receptor: ${trip.firmaEntrega.receptor}`}>
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Recibido
                                  </span>
                                ) : (
                                  <button
                                    onClick={() => { setFirmaModal(trip.id); setFirmaReceptor(''); }}
                                    className="flex items-center gap-1 px-2 py-1.5 bg-slate-50 border border-slate-200 text-slate-500 hover:border-emerald-300 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg text-xs font-semibold transition-colors"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Confirmar
                                  </button>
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
                  {historialViajes.length} viaje{historialViajes.length !== 1 ? 's' : ''} completado{historialViajes.length !== 1 ? 's' : ''}
                </div>
              </>
            )}
          </div>
        </section>

      </main>
    </div>
  );
}
