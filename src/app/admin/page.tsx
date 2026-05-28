"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { provisionNewClient } from '@/app/actions/onboarding';
import { sendExpedienteToCarrier, getAllViajesOperaciones, getUsuarios, createClienteDirecto, getLeadsFromFirestore, getConversionStats, getViajesParaConciliacion, marcarComisionesSolicitadas, crearViaje, actualizarPago, actualizarCostosAdicionales, getNPSStats, guardarPlantilla, getPlantillas, eliminarPlantilla, type Viaje, type Usuario, type LeadProspecto, type ConversionStats, type NPSClienteStat, type PlantillaViaje } from '@/app/actions/operations';
import { ESTATUSES_PAGO } from '@/lib/tripConstants';
import { clearSession } from '@/app/actions/session';
import {
  CheckCircle2, UserPlus, Users, Search, Copy, Loader2,
  ArrowRight, LayoutDashboard, Truck, Briefcase, Send, MapPin, X, Eye, EyeOff, DollarSign, LogOut, RefreshCw, AlertTriangle, Plus, BarChart3, BookMarked, Trash2,
} from 'lucide-react';
import { Toast, useToast } from '@/components/Toast';
import NotificationBell from '@/components/NotificationBell';
import Link from 'next/link';

type ExpedienteEstatus = 'Pendiente' | 'Enviando' | 'Expediente Enviado' | 'Error';

interface ViajeActivo {
  id: string;
  cliente: string;
  origen: string;
  destino: string;
  contenedor: string;
  tipo: 'Full' | 'Sencillo';
  estatus: string;
  tieneDatosCartaPorte: boolean;
  expedienteEstatus: ExpedienteEstatus;
}

// ═══════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════

export default function AdminPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'pipeline' | 'viajes' | 'clientes' | 'conciliacion'>('pipeline');
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { toast, showToast, dismissToast } = useToast();

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await clearSession();
    router.push('/login');
  };

  const [comisiones, setComisiones] = useState<Viaje[]>([]);
  const [isLoadingComisiones, setIsLoadingComisiones] = useState(false);
  const [selectedComisiones, setSelectedComisiones] = useState<Set<string>>(new Set());
  const [isSolicitando, setIsSolicitando] = useState(false);

  // Modal de pago por viaje
  const [pagoModal, setPagoModal] = useState<Viaje | null>(null);
  const [pagoForm, setPagoForm] = useState({
    estatusPago: 'Pendiente',
    metodoPago: '',
    referenciaPago: '',
    montoPagado: 0,
    fechaPago: '',
  });
  const [isSavingPago, setIsSavingPago] = useState(false);

  // Modal costos adicionales
  const [costosModal, setCostosModal] = useState<Viaje | null>(null);
  const [costosDemoras, setCostosDemoras] = useState(0);
  const [costosAdicionales, setCostosAdicionales] = useState(0);
  const [isSavingCostos, setIsSavingCostos] = useState(false);

  const [leads, setLeads] = useState<LeadProspecto[]>([]);
  const [isLoadingLeads, setIsLoadingLeads] = useState(false);
  const [isRefreshingStats, setIsRefreshingStats] = useState(false);
  const [conversionStats, setConversionStats] = useState<ConversionStats | null>(null);
  const [processingEmail, setProcessingEmail] = useState<string | null>(null);
  const [leadToConvert, setLeadToConvert] = useState<LeadProspecto | null>(null);

  const [viajes, setViajes] = useState<ViajeActivo[]>([]);
  const [isLoadingViajes, setIsLoadingViajes] = useState(false);
  const [clientes, setClientes] = useState<Usuario[]>([]);
  const [isLoadingClientes, setIsLoadingClientes] = useState(false);
  const [npsStats, setNpsStats] = useState<NPSClienteStat[]>([]);

  const [searchTerm, setSearchTerm] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({ nombre: '', empresa: '', email: '', telefono: '' });
  const [isCreating, setIsCreating] = useState(false);
  const [createResult, setCreateResult] = useState<{ tempPassword: string } | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Modal "Nuevo Viaje"
  const [showNuevoViajeModal, setShowNuevoViajeModal] = useState(false);
  const [clientesForSelect, setClientesForSelect] = useState<Usuario[]>([]);
  const [isLoadingClientesForSelect, setIsLoadingClientesForSelect] = useState(false);
  const [isCreatingViaje, setIsCreatingViaje] = useState(false);
  const [nuevoViajeForm, setNuevoViajeForm] = useState({
    clienteId: '',
    empresa: '',
    origen: '',
    destino: '',
    tipo: 'Sencillo' as 'Full' | 'Sencillo',
    contenedor: '',
    numeroBL: '',
  });

  // Plantillas de viaje
  const [plantillas, setPlantillas] = useState<PlantillaViaje[]>([]);
  const [isLoadingPlantillas, setIsLoadingPlantillas] = useState(false);
  const [guardarComoPlantilla, setGuardarComoPlantilla] = useState(false);
  const [nombrePlantilla, setNombrePlantilla] = useState('');
  const [showPlantillasModal, setShowPlantillasModal] = useState(false);

  useEffect(() => {
    if (activeTab === 'pipeline' && leads.length === 0) {
      setIsLoadingLeads(true);
      Promise.all([getLeadsFromFirestore(), getConversionStats()]).then(([leadsResult, statsResult]) => {
        if (leadsResult.success && leadsResult.data) setLeads(leadsResult.data);
        if (statsResult.success && statsResult.data) setConversionStats(statsResult.data);
        setIsLoadingLeads(false);
      });
    }
    if (activeTab === 'viajes' && viajes.length === 0) {
      setIsLoadingViajes(true);
      getAllViajesOperaciones().then(result => {
        if (result.success && result.data) {
          setViajes(result.data
            .filter(v => v.estatus !== 'Entregado' && v.estatus !== 'Cancelado')
            .map(v => ({
              id: v.id,
              cliente: v.empresa ?? v.clienteId,
              origen: v.origen,
              destino: v.destino,
              contenedor: v.contenedor ?? '—',
              tipo: v.tipo,
              estatus: v.estatus,
              tieneDatosCartaPorte: !!v.datosCartaPorte,
              expedienteEstatus: 'Pendiente' as ExpedienteEstatus,
            })));
        }
        setIsLoadingViajes(false);
      });
    }
    if (activeTab === 'clientes' && clientes.length === 0) {
      setIsLoadingClientes(true);
      Promise.all([getUsuarios(), getNPSStats()]).then(([usersResult, npsResult]) => {
        if (usersResult.success && usersResult.data) setClientes(usersResult.data);
        if (npsResult.success && npsResult.data) setNpsStats(npsResult.data);
        setIsLoadingClientes(false);
      });
    }
    if (activeTab === 'conciliacion' && comisiones.length === 0) {
      setIsLoadingComisiones(true);
      getViajesParaConciliacion().then(result => {
        if (result.success && result.data) setComisiones(result.data);
        setIsLoadingComisiones(false);
      });
    }
  }, [activeTab]);

  const refreshStats = async () => {
    setIsRefreshingStats(true);
    const [leadsResult, statsResult] = await Promise.all([getLeadsFromFirestore(), getConversionStats()]);
    if (leadsResult.success && leadsResult.data) setLeads(leadsResult.data);
    if (statsResult.success && statsResult.data) setConversionStats(statsResult.data);
    setIsRefreshingStats(false);
  };

  const handleOpenPagoModal = (viaje: Viaje) => {
    setPagoModal(viaje);
    setPagoForm({
      estatusPago: viaje.estatusPago ?? 'Pendiente',
      metodoPago: viaje.metodoPago ?? '',
      referenciaPago: viaje.referenciaPago ?? '',
      montoPagado: viaje.montoPagado ?? viaje.tarifaCotizada ?? 0,
      fechaPago: viaje.fechaPago ? viaje.fechaPago.substring(0, 10) : '',
    });
  };

  const handleGuardarPago = async () => {
    if (!pagoModal) return;
    setIsSavingPago(true);
    const result = await actualizarPago(pagoModal.id, {
      estatusPago: pagoForm.estatusPago,
      metodoPago: pagoForm.metodoPago || undefined,
      referenciaPago: pagoForm.referenciaPago || undefined,
      montoPagado: pagoForm.montoPagado || undefined,
      fechaPago: pagoForm.fechaPago || undefined,
    });
    if (result.success) {
      setComisiones(prev => prev.map(v =>
        v.id === pagoModal.id ? { ...v, ...pagoForm } : v
      ));
      showToast('Pago registrado correctamente.', 'success');
      setPagoModal(null);
    } else {
      showToast(result.error ?? 'Error al guardar pago.', 'error');
    }
    setIsSavingPago(false);
  };

  const handleOpenCostosModal = (viaje: Viaje) => {
    setCostosModal(viaje);
    setCostosDemoras(viaje.costosDemoras ?? 0);
    setCostosAdicionales(viaje.costosAdicionales ?? 0);
  };

  const handleGuardarCostos = async () => {
    if (!costosModal) return;
    setIsSavingCostos(true);
    const result = await actualizarCostosAdicionales(costosModal.id, costosDemoras, costosAdicionales);
    if (result.success) {
      const tarifa = costosModal.tarifaCotizada ?? 0;
      const costo = costosModal.costoTransporte ?? 0;
      const nuevaComision = tarifa - costo - costosDemoras - costosAdicionales;
      setComisiones(prev => prev.map(v =>
        v.id === costosModal.id
          ? { ...v, costosDemoras, costosAdicionales, comisionMorf: nuevaComision }
          : v
      ));
      showToast('Costos actualizados.', 'success');
      setCostosModal(null);
    } else {
      showToast(result.error ?? 'Error al guardar costos.', 'error');
    }
    setIsSavingCostos(false);
  };

  const handleSolicitarComisiones = async () => {
    if (selectedComisiones.size === 0) return;
    setIsSolicitando(true);
    const result = await marcarComisionesSolicitadas(Array.from(selectedComisiones));
    if (result.success) {
      showToast('Comisiones marcadas como solicitadas.', 'success');
      setComisiones(prev => prev.filter(v => !selectedComisiones.has(v.id)));
      setSelectedComisiones(new Set());
    } else {
      showToast(result.error || 'Error al solicitar.', 'error');
    }
    setIsSolicitando(false);
  };

  const toggleComision = (id: string) => {
    const newSet = new Set(selectedComisiones);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedComisiones(newSet);
  };

  const toggleAllComisiones = () => {
    if (selectedComisiones.size === comisiones.length) {
      setSelectedComisiones(new Set());
    } else {
      setSelectedComisiones(new Set(comisiones.map(v => v.id)));
    }
  };

  const handleConfirmConvertirLead = async () => {
    if (!leadToConvert) return;
    const lead = leadToConvert;
    setLeadToConvert(null);
    setProcessingEmail(lead.email);
    try {
      const result = await provisionNewClient({
        nombre: lead.nombre,
        empresa: lead.empresa,
        email: lead.email,
        telefono: lead.telefono,
        origen: lead.origen,
        destino: lead.destino,
        configuracion: lead.configuracion,
        pesoTon: lead.pesoTon,
        tipoContenedor: lead.tipoContenedor,
      });
      if (result.success) {
        showToast('Cliente provisionado. Accesos enviados y viaje creado en consola operativa.', 'success');
        setLeads(prev => prev.filter(l => l.email !== lead.email));
      } else {
        showToast(result.error || 'Error al provisionar cliente.', 'error');
      }
    } catch {
      showToast('Error crítico de red o servidor.', 'error');
    } finally {
      setProcessingEmail(null);
    }
  };

  const handleNotificarTransportista = async (viajeId: string) => {
    setViajes(prev => prev.map(v => v.id === viajeId ? { ...v, expedienteEstatus: 'Enviando' } : v));
    try {
      const result = await sendExpedienteToCarrier(viajeId);
      if (result.success) {
        setViajes(prev => prev.map(v => v.id === viajeId ? { ...v, expedienteEstatus: 'Expediente Enviado' } : v));
        showToast(`Expediente de ${viajeId} enviado al transportista.`, 'success');
      } else {
        setViajes(prev => prev.map(v => v.id === viajeId ? { ...v, expedienteEstatus: 'Error' } : v));
        showToast(result.error || 'Error al enviar expediente.', 'error');
      }
    } catch {
      setViajes(prev => prev.map(v => v.id === viajeId ? { ...v, expedienteEstatus: 'Error' } : v));
      showToast('Error crítico de red o servidor.', 'error');
    }
  };

  const filteredClientes = clientes.filter(c =>
    c.empresa.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCreateCliente = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    setIsCreating(true);
    const result = await createClienteDirecto(
      createForm.nombre, createForm.empresa, createForm.email, createForm.telefono || undefined
    );
    setIsCreating(false);
    if (result.success && result.tempPassword) {
      setCreateResult({ tempPassword: result.tempPassword });
      setClientes(prev => [...prev, {
        id: '...',
        nombre: createForm.nombre,
        empresa: createForm.empresa,
        email: createForm.email,
        role: 'cliente',
      }]);
    } else {
      showToast(result.error || 'Error al crear cliente.', 'error');
      setShowCreateModal(false);
    }
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setCreateForm({ nombre: '', empresa: '', email: '', telefono: '' });
    setCreateResult(null);
    setShowPassword(false);
  };

  const handleOpenNuevoViaje = async () => {
    setShowNuevoViajeModal(true);
    if (clientesForSelect.length === 0) {
      setIsLoadingClientesForSelect(true);
      const result = await getUsuarios();
      if (result.success && result.data) {
        setClientesForSelect(result.data.filter(u => u.role === 'cliente'));
      }
      setIsLoadingClientesForSelect(false);
    }
  };

  const handleNuevoViajeSubmit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    if (!nuevoViajeForm.clienteId) return;
    setIsCreatingViaje(true);
    const result = await crearViaje({
      clienteId: nuevoViajeForm.clienteId,
      empresa: nuevoViajeForm.empresa,
      origen: nuevoViajeForm.origen,
      destino: nuevoViajeForm.destino,
      tipo: nuevoViajeForm.tipo,
      contenedor: nuevoViajeForm.contenedor || undefined,
      numeroBL: nuevoViajeForm.numeroBL || undefined,
    });
    setIsCreatingViaje(false);
    if (result.success) {
      showToast(`Viaje ${result.viajeId} creado. El cliente recibirá notificación por correo.`, 'success');
      setShowNuevoViajeModal(false);
      setNuevoViajeForm({ clienteId: '', empresa: '', origen: '', destino: '', tipo: 'Sencillo', contenedor: '', numeroBL: '' });
      // Refrescar lista de viajes si el tab está activo
      setViajes([]);
      if (activeTab === 'viajes') {
        setIsLoadingViajes(true);
        getAllViajesOperaciones().then(res => {
          if (res.success && res.data) {
            setViajes(res.data
              .filter(v => v.estatus !== 'Entregado' && v.estatus !== 'Cancelado')
              .map(v => ({
                id: v.id,
                cliente: v.empresa ?? v.clienteId,
                origen: v.origen,
                destino: v.destino,
                contenedor: v.contenedor ?? '—',
                tipo: v.tipo,
                estatus: v.estatus,
                tieneDatosCartaPorte: !!v.datosCartaPorte,
                expedienteEstatus: 'Pendiente' as ExpedienteEstatus,
              })));
          }
          setIsLoadingViajes(false);
        });
      }
    } else {
      showToast(result.error || 'Error al crear el viaje.', 'error');
    }
  };

  const handleOpenNuevoViajeWithPlantillas = async () => {
    handleOpenNuevoViaje();
    if (plantillas.length === 0) {
      setIsLoadingPlantillas(true);
      const r = await getPlantillas();
      if (r.success && r.data) setPlantillas(r.data);
      setIsLoadingPlantillas(false);
    }
  };

  const handleCargarPlantilla = (p: PlantillaViaje) => {
    const cliente = clientesForSelect.find(c => c.id === p.clienteId);
    setNuevoViajeForm({
      clienteId: p.clienteId,
      empresa: p.empresa,
      origen: p.origen,
      destino: p.destino,
      tipo: p.tipo,
      contenedor: '',
      numeroBL: '',
    });
    if (!cliente && clientesForSelect.length === 0) {
      getUsuarios().then(r => { if (r.success && r.data) setClientesForSelect(r.data.filter(u => u.role === 'cliente')); });
    }
  };

  const handleNuevoViajeSubmitConPlantilla = async (e: { preventDefault(): void }) => {
    await handleNuevoViajeSubmit(e);
    if (guardarComoPlantilla && nombrePlantilla.trim() && nuevoViajeForm.clienteId) {
      await guardarPlantilla({
        nombre: nombrePlantilla.trim(),
        clienteId: nuevoViajeForm.clienteId,
        empresa: nuevoViajeForm.empresa,
        origen: nuevoViajeForm.origen,
        destino: nuevoViajeForm.destino,
        tipo: nuevoViajeForm.tipo,
      }).catch(() => {});
      setPlantillas([]);
      setGuardarComoPlantilla(false);
      setNombrePlantilla('');
    }
  };

  const handleEliminarPlantilla = async (id: string) => {
    await eliminarPlantilla(id);
    setPlantillas(prev => prev.filter(p => p.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-12 font-inter pb-24 relative">

      {toast && <Toast message={toast.message} type={toast.type} onDismiss={dismissToast} />}

      {/* MODAL: REGISTRAR PAGO */}
      {pagoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 relative">
            <button onClick={() => setPagoModal(null)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700">
              <X className="w-5 h-5" />
            </button>
            <div className="w-12 h-12 bg-emerald-100 rounded-2xl flex items-center justify-center mb-4">
              <DollarSign className="w-6 h-6 text-emerald-600" />
            </div>
            <h2 className="font-montserrat font-bold text-xl text-slate-900 mb-1">Registrar Pago</h2>
            <p className="text-slate-500 text-sm mb-6">Viaje <span className="font-mono font-bold text-slate-700">{pagoModal.id}</span> — {pagoModal.empresa}</p>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Estatus de Pago</label>
                <select
                  value={pagoForm.estatusPago}
                  onChange={e => setPagoForm(f => ({ ...f, estatusPago: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-slate-50"
                >
                  {ESTATUSES_PAGO.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Método de Pago</label>
                  <input
                    value={pagoForm.metodoPago}
                    onChange={e => setPagoForm(f => ({ ...f, metodoPago: e.target.value }))}
                    placeholder="Transferencia, Cheque..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-slate-50"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Referencia</label>
                  <input
                    value={pagoForm.referenciaPago}
                    onChange={e => setPagoForm(f => ({ ...f, referenciaPago: e.target.value }))}
                    placeholder="SPEI-12345"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-slate-50"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Monto Pagado (MXN)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">$</span>
                    <input
                      type="number"
                      min={0}
                      value={pagoForm.montoPagado || ''}
                      onChange={e => setPagoForm(f => ({ ...f, montoPagado: Number(e.target.value) }))}
                      placeholder="0"
                      className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-slate-50"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Fecha de Pago</label>
                  <input
                    type="date"
                    value={pagoForm.fechaPago}
                    onChange={e => setPagoForm(f => ({ ...f, fechaPago: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-slate-50"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setPagoModal(null)} className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors">
                  Cancelar
                </button>
                <button
                  onClick={handleGuardarPago}
                  disabled={isSavingPago}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  {isSavingPago ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Guardar Pago
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: COSTOS ADICIONALES */}
      {costosModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-8 relative">
            <button onClick={() => setCostosModal(null)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700">
              <X className="w-5 h-5" />
            </button>
            <h2 className="font-montserrat font-bold text-xl text-slate-900 mb-1">Costos Adicionales</h2>
            <p className="text-slate-500 text-sm mb-6 font-mono">{costosModal.id}</p>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Demoras / Demurrage (MXN)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">$</span>
                  <input type="number" min={0} value={costosDemoras || ''}
                    onChange={e => setCostosDemoras(Number(e.target.value))}
                    className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-slate-50" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Otros Gastos (casetas, esperas, etc.)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">$</span>
                  <input type="number" min={0} value={costosAdicionales || ''}
                    onChange={e => setCostosAdicionales(Number(e.target.value))}
                    className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-slate-50" />
                </div>
              </div>
              {(costosDemoras > 0 || costosAdicionales > 0) && costosModal.tarifaCotizada && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs space-y-1">
                  <p className="font-bold text-amber-800">Impacto en comisión MORF</p>
                  <p className="text-amber-700">
                    ${(costosModal.tarifaCotizada - (costosModal.costoTransporte ?? 0) - costosDemoras - costosAdicionales).toLocaleString('es-MX')} MXN
                  </p>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button onClick={() => setCostosModal(null)} className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors">Cancelar</button>
                <button
                  onClick={handleGuardarCostos}
                  disabled={isSavingCostos}
                  className="flex-1 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  {isSavingCostos ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Guardar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRMACIÓN CONVERTIR LEAD */}
      {leadToConvert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 relative animate-in fade-in zoom-in-95 duration-200">
            <button onClick={() => setLeadToConvert(null)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 transition-colors">
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-amber-100 rounded-2xl flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <h2 className="font-montserrat font-bold text-xl text-slate-900">Confirmar Conversión</h2>
                <p className="text-slate-500 text-sm mt-0.5">Se creará una cuenta de Firebase Auth y un viaje operativo.</p>
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3 mb-6 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Empresa</span>
                <span className="font-bold text-slate-800">{leadToConvert.empresa}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Contacto</span>
                <span className="font-semibold text-slate-700">{leadToConvert.nombre}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Correo</span>
                <span className="font-mono text-xs text-slate-700 text-right">{leadToConvert.email}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-3">
                <span className="text-slate-500">Ruta</span>
                <span className="font-semibold text-[#7C3AED] text-right">{leadToConvert.origen} → {leadToConvert.destino}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Configuración</span>
                <span className="font-bold text-slate-800">{leadToConvert.configuracion} · {leadToConvert.pesoTon} Tons</span>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setLeadToConvert(null)}
                className="flex-1 py-3 px-4 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmConvertirLead}
                disabled={!!processingEmail}
                className="flex-1 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:bg-slate-300 text-white font-semibold py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {processingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
                Convertir a Cliente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NUEVO CLIENTE */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 relative animate-in fade-in zoom-in-95 duration-200">
            <button onClick={closeCreateModal} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 transition-colors">
              <X className="w-5 h-5" />
            </button>

            {createResult ? (
              <div className="text-center">
                <div className="w-14 h-14 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                </div>
                <h2 className="font-montserrat font-bold text-xl text-slate-900 mb-1">Cliente creado</h2>
                <p className="text-slate-500 text-sm mb-6">
                  Comparte estas credenciales con <strong>{createForm.nombre}</strong>. El cliente accede a su dashboard en <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">/login</code>.
                </p>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-left space-y-3 mb-6">
                  <div>
                    <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-1">Correo</p>
                    <p className="font-mono text-sm text-slate-800 select-all">{createForm.email}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-1">Contraseña temporal</p>
                    <div className="flex items-center gap-2">
                      <p className="font-mono text-sm text-slate-800 select-all flex-1">
                        {showPassword ? createResult.tempPassword : '••••••••••••••'}
                      </p>
                      <button onClick={() => setShowPassword(p => !p)} className="text-slate-400 hover:text-slate-700">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => navigator.clipboard.writeText(createResult.tempPassword)}
                        className="text-slate-400 hover:text-[#7C3AED]"
                        title="Copiar"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
                <button
                  onClick={closeCreateModal}
                  className="w-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold py-3 rounded-xl transition-colors"
                >
                  Listo
                </button>
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <div className="w-12 h-12 bg-purple-100 rounded-2xl flex items-center justify-center mb-4">
                    <UserPlus className="w-6 h-6 text-[#7C3AED]" />
                  </div>
                  <h2 className="font-montserrat font-bold text-xl text-slate-900">Nuevo Cliente</h2>
                  <p className="text-slate-500 text-sm mt-1">Se creará la cuenta y se generará una contraseña temporal.</p>
                </div>
                <form onSubmit={handleCreateCliente} className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Nombre completo</label>
                    <input
                      required
                      value={createForm.nombre}
                      onChange={e => setCreateForm(f => ({ ...f, nombre: e.target.value }))}
                      placeholder="Ana Rodríguez"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED] bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Empresa</label>
                    <input
                      required
                      value={createForm.empresa}
                      onChange={e => setCreateForm(f => ({ ...f, empresa: e.target.value }))}
                      placeholder="Importaciones SA de CV"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED] bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Correo corporativo</label>
                    <input
                      required
                      type="email"
                      value={createForm.email}
                      onChange={e => setCreateForm(f => ({ ...f, email: e.target.value }))}
                      placeholder="logistica@empresa.com"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED] bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Teléfono <span className="text-slate-400 normal-case font-normal">(opcional)</span></label>
                    <input
                      value={createForm.telefono}
                      onChange={e => setCreateForm(f => ({ ...f, telefono: e.target.value }))}
                      placeholder="+52 55 1234 5678"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED] bg-slate-50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="w-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:bg-slate-300 text-white font-semibold py-3.5 rounded-xl transition-colors flex items-center justify-center gap-2 mt-2"
                  >
                    {isCreating ? <><Loader2 className="w-4 h-4 animate-spin" /> Creando cuenta...</> : <><UserPlus className="w-4 h-4" /> Crear Cliente</>}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODAL: NUEVO VIAJE */}
      {showNuevoViajeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg p-8 relative animate-in fade-in zoom-in-95 duration-200">
            <button onClick={() => setShowNuevoViajeModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 transition-colors">
              <X className="w-5 h-5" />
            </button>
            <div className="mb-6">
              <div className="w-12 h-12 bg-teal-100 rounded-2xl flex items-center justify-center mb-4">
                <Truck className="w-6 h-6 text-teal-600" />
              </div>
              <h2 className="font-montserrat font-bold text-xl text-slate-900">Nuevo Viaje</h2>
              <p className="text-slate-500 text-sm mt-1">Se creará el viaje y el cliente recibirá notificación para aceptarlo y subir su documentación.</p>
            </div>
            {/* Plantillas guardadas */}
            {(plantillas.length > 0 || isLoadingPlantillas) && (
              <div className="mb-4 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <BookMarked className="w-3.5 h-3.5" /> Plantillas guardadas
                  </p>
                </div>
                {isLoadingPlantillas ? (
                  <div className="h-8 bg-slate-200 rounded animate-pulse" />
                ) : (
                  <div className="space-y-1.5">
                    {plantillas.map(p => (
                      <div key={p.id} className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-3 py-2">
                        <button
                          type="button"
                          onClick={() => handleCargarPlantilla(p)}
                          className="text-left flex-1 hover:text-[#7C3AED] transition-colors"
                        >
                          <span className="text-sm font-semibold text-slate-700">{p.nombre}</span>
                          <span className="text-xs text-slate-400 ml-2">{p.origen} → {p.destino}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEliminarPlantilla(p.id)}
                          className="text-slate-300 hover:text-red-500 transition-colors ml-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <form onSubmit={handleNuevoViajeSubmitConPlantilla} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Cliente</label>
                {isLoadingClientesForSelect ? (
                  <div className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 animate-pulse h-11" />
                ) : (
                  <select
                    required
                    value={nuevoViajeForm.clienteId}
                    onChange={e => {
                      const selected = clientesForSelect.find(c => c.id === e.target.value);
                      setNuevoViajeForm(f => ({ ...f, clienteId: e.target.value, empresa: selected?.empresa ?? '' }));
                    }}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED] bg-slate-50"
                  >
                    <option value="">— Selecciona un cliente —</option>
                    {clientesForSelect.map(c => (
                      <option key={c.id} value={c.id}>{c.empresa} ({c.email})</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Origen</label>
                  <input
                    required
                    value={nuevoViajeForm.origen}
                    onChange={e => setNuevoViajeForm(f => ({ ...f, origen: e.target.value }))}
                    placeholder="Veracruz, Ver."
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED] bg-slate-50"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Destino</label>
                  <input
                    required
                    value={nuevoViajeForm.destino}
                    onChange={e => setNuevoViajeForm(f => ({ ...f, destino: e.target.value }))}
                    placeholder="CDMX, CDMX"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED] bg-slate-50"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Configuración</label>
                  <select
                    value={nuevoViajeForm.tipo}
                    onChange={e => setNuevoViajeForm(f => ({ ...f, tipo: e.target.value as 'Full' | 'Sencillo' }))}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED] bg-slate-50"
                  >
                    <option value="Sencillo">Sencillo</option>
                    <option value="Full">Full</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Contenedor <span className="text-slate-400 normal-case font-normal">(opcional)</span></label>
                  <input
                    value={nuevoViajeForm.contenedor}
                    onChange={e => setNuevoViajeForm(f => ({ ...f, contenedor: e.target.value }))}
                    placeholder="MSCU1234567"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED] bg-slate-50"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Número BL <span className="text-slate-400 normal-case font-normal">(opcional)</span></label>
                <input
                  value={nuevoViajeForm.numeroBL}
                  onChange={e => setNuevoViajeForm(f => ({ ...f, numeroBL: e.target.value }))}
                  placeholder="MEDUV1234567"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED] bg-slate-50"
                />
              </div>
              {/* Guardar como plantilla */}
              <div className="pt-1 border-t border-slate-100">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={guardarComoPlantilla}
                    onChange={e => setGuardarComoPlantilla(e.target.checked)}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-400"
                  />
                  <span className="text-xs font-semibold text-slate-600">Guardar como plantilla para uso futuro</span>
                </label>
                {guardarComoPlantilla && (
                  <input
                    value={nombrePlantilla}
                    onChange={e => setNombrePlantilla(e.target.value)}
                    placeholder="Nombre de la plantilla (ej. Veracruz → CDMX Sencillo)"
                    className="mt-2 w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 bg-slate-50"
                  />
                )}
              </div>
              <button
                type="submit"
                disabled={isCreatingViaje || !nuevoViajeForm.clienteId}
                className="w-full bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white font-semibold py-3.5 rounded-xl transition-colors flex items-center justify-center gap-2 mt-2"
              >
                {isCreatingViaje ? <><Loader2 className="w-4 h-4 animate-spin" /> Creando...</> : <><Plus className="w-4 h-4" /> Crear Viaje y Notificar Cliente</>}
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div>
            <h1 className="font-montserrat font-extrabold text-3xl text-slate-900 mb-2">Administración General</h1>
            <p className="text-slate-600">Pipeline de Ventas B2B, Viajes Activos y Directorio de Clientes.</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell variant="dark" />
            <Link
              href="/admin/kpis"
              className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 px-4 py-2.5 rounded-full font-semibold transition-colors shadow-sm text-sm"
            >
              <BarChart3 className="w-4 h-4" /> KPIs
            </Link>
            <Link
              href="/monitor"
              className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 px-4 py-2.5 rounded-full font-semibold transition-colors shadow-sm text-sm"
            >
              <LayoutDashboard className="w-4 h-4" /> Centro de Despacho
            </Link>
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="flex items-center gap-2 bg-slate-900 hover:bg-red-600 disabled:bg-slate-400 text-white px-4 py-2.5 rounded-full font-semibold transition-colors shadow-sm text-sm"
              title="Cerrar sesión"
            >
              {isLoggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
              <span className="hidden sm:inline">{isLoggingOut ? 'Saliendo...' : 'Cerrar sesión'}</span>
            </button>
          </div>
        </div>

        {/* TABS */}
        <div className="flex gap-2 mb-8 bg-slate-200/50 p-1 rounded-2xl w-full max-w-lg">
          {(
            [
              { key: 'pipeline', icon: Briefcase, label: 'Bandeja B2B' },
              { key: 'viajes',   icon: Truck,    label: 'Viajes Activos' },
              { key: 'clientes', icon: Users,     label: 'Directorio' },
              { key: 'conciliacion', icon: DollarSign, label: 'Conciliación' },
            ] as const
          ).map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl font-bold text-sm transition-all ${
                activeTab === key ? 'bg-white text-[#7C3AED] shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {/* TAB 1: PIPELINE B2B */}
        {activeTab === 'pipeline' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* KPI Banner */}
            {conversionStats ? (
              <div>
                <div className="flex justify-end mb-2">
                  <button
                    onClick={refreshStats}
                    disabled={isRefreshingStats}
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700 disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingStats ? 'animate-spin' : ''}`} />
                    Actualizar KPIs
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Total Leads</p>
                    <p className="text-3xl font-bold text-slate-900">{conversionStats.totalLeads}</p>
                    <p className="text-xs text-slate-400 mt-1">Pipeline acumulado</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-5">
                    <p className="text-xs font-semibold text-emerald-500 uppercase tracking-wider mb-1">Convertidos</p>
                    <p className="text-3xl font-bold text-emerald-600">{conversionStats.convertidos}</p>
                    <p className="text-xs text-emerald-400 mt-1">Clientes activos</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-purple-200 shadow-sm p-5">
                    <p className="text-xs font-semibold text-purple-500 uppercase tracking-wider mb-1">Tasa Conversión</p>
                    <p className="text-3xl font-bold text-purple-600">{conversionStats.tasaConversion}%</p>
                    <p className="text-xs text-purple-400 mt-1">Leads → Clientes</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-teal-200 shadow-sm p-5">
                    <p className="text-xs font-semibold text-teal-500 uppercase tracking-wider mb-1">Viajes este Mes</p>
                    <p className="text-3xl font-bold text-teal-600">{conversionStats.viajesEsteMes}</p>
                    <p className="text-xs text-teal-400 mt-1">Operaciones reales</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-5">
                    <p className="text-xs font-semibold text-amber-500 uppercase tracking-wider mb-1">Utilidad Proyectada</p>
                    <p className="text-2xl font-bold text-amber-600">
                      {conversionStats.utilidadProyectada > 0
                        ? `$${Math.round(conversionStats.utilidadProyectada / 1000)}k`
                        : '—'}
                    </p>
                    <p className="text-xs text-amber-400 mt-1">En Tránsito · MORF</p>
                  </div>
                </div>
              </div>
            ) : isLoadingLeads ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[1,2,3,4,5].map(i => (
                  <div key={i} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 animate-pulse">
                    <div className="h-3 bg-slate-200 rounded w-1/2 mb-3" />
                    <div className="h-8 bg-slate-200 rounded w-2/3" />
                  </div>
                ))}
              </div>
            ) : null}

            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-8">
              <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-4">
                <h2 className="font-montserrat font-bold text-xl text-slate-800 flex items-center gap-2">
                  <UserPlus className="w-6 h-6 text-[#7C3AED]" /> Prospectos Listos para Operar
                </h2>
                <span className="bg-purple-100 text-purple-700 font-bold px-3 py-1 rounded-full text-sm">
                  {leads.length} Nuevos
                </span>
              </div>

              {leads.length === 0 ? (
                <div className="text-center py-16 px-4 bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
                  <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <h3 className="font-bold text-slate-700 text-lg mb-1">Tu bandeja está limpia</h3>
                  <p className="text-slate-500 text-sm">No hay nuevos leads capturados.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {leads.map((lead, idx) => (
                    <div key={idx} className="border border-slate-200 rounded-2xl p-5 hover:border-purple-300 transition-colors bg-slate-50 hover:bg-white group">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        <div className="space-y-2 flex-1">
                          <h3 className="font-bold text-slate-900 text-lg">{lead.empresa}</h3>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                            <span className="flex items-center gap-1.5"><UserPlus className="w-3.5 h-3.5" /> {lead.nombre}</span>
                            <span className="text-slate-300">•</span>
                            <span>{lead.email}</span>
                            <span className="text-slate-300">•</span>
                            <span>{lead.telefono}</span>
                          </div>
                        </div>
                        <div className="bg-white border border-slate-200 p-4 rounded-xl flex-1 max-w-sm w-full shadow-sm">
                          <div className="flex justify-between items-center mb-2 border-b border-slate-100 pb-2">
                            <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase ${lead.configuracion === 'Full' ? 'bg-purple-100 text-purple-700' : 'bg-teal-100 text-teal-700'}`}>
                              {lead.configuracion === 'Full' ? '🚛 FULL' : '🚚 SENCILLO'}
                            </span>
                            <span className="text-xs font-bold text-slate-500">{lead.pesoTon} Tons</span>
                          </div>
                          <p className="text-xs text-slate-500 flex items-center justify-between">
                            <span className="font-semibold text-slate-700 truncate mr-2">{lead.origen}</span>
                            <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="font-semibold text-[#7C3AED] truncate ml-2 text-right">{lead.destino}</span>
                          </p>
                        </div>
                        <div className="shrink-0 flex items-center justify-end w-full lg:w-auto">
                          <button
                            onClick={() => setLeadToConvert(lead)}
                            disabled={!!processingEmail}
                            className="w-full lg:w-auto bg-[#7C3AED] hover:bg-[#6D28D9] disabled:bg-slate-300 text-white font-semibold py-3 px-6 rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
                          >
                            {processingEmail === lead.email ? (
                              <><Loader2 className="w-5 h-5 animate-spin" /> Provisionando...</>
                            ) : (
                              <>Convertir a Cliente <Truck className="w-4 h-4 ml-1" /></>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: VIAJES ACTIVOS */}
        {activeTab === 'viajes' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-8">
              <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-4">
                <h2 className="font-montserrat font-bold text-xl text-slate-800 flex items-center gap-2">
                  <Truck className="w-6 h-6 text-[#7C3AED]" /> Viajes en Operación
                </h2>
                <div className="flex items-center gap-3">
                  <span className="bg-teal-100 text-teal-700 font-bold px-3 py-1 rounded-full text-sm">
                    {viajes.length} Activos
                  </span>
                  <button
                    onClick={handleOpenNuevoViajeWithPlantillas}
                    className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white font-semibold px-4 py-2 rounded-xl text-sm transition-colors shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Nuevo Viaje
                  </button>
                </div>
              </div>

              {isLoadingViajes ? (
                <div className="animate-pulse space-y-4">
                  {[1, 2, 3].map(i => <div key={i} className="h-24 bg-slate-50 rounded-2xl border border-slate-200" />)}
                </div>
              ) : viajes.length === 0 ? (
                <div className="text-center py-12 text-slate-400">No hay viajes activos en operación.</div>
              ) : (
                <div className="space-y-4">
                  {viajes.map((viaje) => {
                    const enviado = viaje.expedienteEstatus === 'Expediente Enviado';
                    const enviando = viaje.expedienteEstatus === 'Enviando';

                    return (
                      <div
                        key={viaje.id}
                        className={`border rounded-2xl p-5 transition-colors ${
                          enviado ? 'border-teal-200 bg-teal-50/30' : 'border-slate-200 bg-slate-50 hover:bg-white'
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="bg-slate-100 text-slate-700 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">{viaje.id}</span>
                              <span className={`text-xs font-bold px-3 py-1 rounded-full ${viaje.tipo === 'Full' ? 'bg-purple-100 text-purple-700' : 'bg-teal-100 text-teal-700'}`}>
                                {viaje.tipo === 'Full' ? '🚛 FULL' : '🚚 SENCILLO'}
                              </span>
                              {!viaje.tieneDatosCartaPorte && (
                                <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-700">
                                  Sin instrucciones
                                </span>
                              )}
                            </div>
                            <p className="font-bold text-slate-900">{viaje.cliente}</p>
                            <p className="text-sm text-slate-500 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              {viaje.origen}
                              <ArrowRight className="w-3 h-3 text-slate-300" />
                              <MapPin className="w-3.5 h-3.5 text-purple-500" />
                              {viaje.destino}
                            </p>
                            <p className="text-xs text-slate-400">{viaje.contenedor}</p>
                          </div>

                          <div className="shrink-0 flex flex-col items-end gap-2">
                            <span className="text-xs text-slate-500">{viaje.estatus}</span>

                            {enviado ? (
                              <div className="flex items-center gap-2 text-teal-700 bg-teal-100 px-4 py-2 rounded-xl text-sm font-bold">
                                <CheckCircle2 className="w-4 h-4" /> Expediente Enviado
                              </div>
                            ) : (
                              <button
                                onClick={() => handleNotificarTransportista(viaje.id)}
                                disabled={enviando || !viaje.tieneDatosCartaPorte}
                                title={!viaje.tieneDatosCartaPorte ? 'El cliente aún no ha enviado las instrucciones de embarque' : ''}
                                className="flex items-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-5 rounded-xl transition-all shadow-md text-sm"
                              >
                                {enviando ? (
                                  <><Loader2 className="w-4 h-4 animate-spin" /> Enviando...</>
                                ) : (
                                  <><Send className="w-4 h-4" /> Notificar a Transportista</>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: DIRECTORIO */}
        {activeTab === 'clientes' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-8">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4 border-b border-slate-100 pb-4">
                <h2 className="font-montserrat font-bold text-xl text-slate-800 flex items-center gap-2">
                  <Users className="w-6 h-6 text-slate-400" /> Directorio de Clientes
                </h2>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-56">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      placeholder="Buscar empresa..."
                      className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                    />
                  </div>
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold px-4 py-2 rounded-xl text-sm flex items-center gap-2 transition-colors shadow-sm shrink-0"
                  >
                    <UserPlus className="w-4 h-4" /> Nuevo Cliente
                  </button>
                </div>
              </div>

              {isLoadingClientes ? (
                <div className="animate-pulse space-y-3 py-4">
                  {[1, 2, 3].map(i => <div key={i} className="h-10 bg-slate-50 rounded-lg" />)}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                        <th className="pb-3 font-semibold">Empresa</th>
                        <th className="pb-3 font-semibold">Correo</th>
                        <th className="pb-3 font-semibold text-center">NPS</th>
                        <th className="pb-3 font-semibold text-center">Días Pago</th>
                        <th className="pb-3 font-semibold text-right">UID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredClientes.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-400">No hay clientes registrados o no coinciden con la búsqueda.</td>
                        </tr>
                      ) : (
                        filteredClientes.map(c => {
                          const nps = npsStats.find(n => n.clienteId === c.id);
                          const diasPago = c.diasPromedioPago;
                          return (
                            <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors">
                              <td className="py-4 font-bold text-slate-800">{c.empresa}</td>
                              <td className="py-4 text-slate-600 text-sm">{c.email}</td>
                              <td className="py-4 text-center">
                                {nps ? (
                                  <div className="inline-flex flex-col items-center">
                                    <span className="text-base font-bold text-amber-500">
                                      {'★'.repeat(Math.round(nps.promedioNPS))}{'☆'.repeat(5 - Math.round(nps.promedioNPS))}
                                    </span>
                                    <span className="text-[10px] text-slate-400">{nps.promedioNPS}/5 · {nps.totalCalificados} viaje{nps.totalCalificados !== 1 ? 's' : ''}</span>
                                  </div>
                                ) : (
                                  <span className="text-slate-300 text-xs">Sin calificar</span>
                                )}
                              </td>
                              <td className="py-4 text-center">
                                {diasPago !== null && diasPago !== undefined ? (
                                  <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${
                                    diasPago <= 7 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : diasPago <= 15 ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                    : 'bg-red-50 text-red-700 border border-red-200'
                                  }`}>
                                    {diasPago}d
                                    {c.totalPagos && <span className="text-[9px] opacity-70">/{c.totalPagos} pagos</span>}
                                  </span>
                                ) : (
                                  <span className="text-slate-300 text-xs">—</span>
                                )}
                              </td>
                              <td className="py-4 text-right">
                                <span className="inline-flex items-center gap-2 bg-slate-100 border border-slate-200 text-slate-600 px-3 py-1 rounded-md text-xs font-mono">
                                  {c.id.substring(0, 8)}...
                                  <button onClick={() => navigator.clipboard.writeText(c.id)} className="hover:text-[#7C3AED] transition-colors" title="Copiar UID">
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: CONCILIACIÓN */}
        {activeTab === 'conciliacion' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-8">
              <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-4">
                <h2 className="font-montserrat font-bold text-xl text-slate-800 flex items-center gap-2">
                  <DollarSign className="w-6 h-6 text-[#7C3AED]" /> Conciliación de Comisiones
                </h2>
                {selectedComisiones.size > 0 && (
                  <button
                    onClick={handleSolicitarComisiones}
                    disabled={isSolicitando}
                    className="bg-[#7C3AED] hover:bg-[#6D28D9] disabled:bg-slate-300 text-white font-semibold py-2 px-4 rounded-xl transition-all shadow-md flex items-center gap-2 text-sm"
                  >
                    {isSolicitando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Marcar Solicitada ({selectedComisiones.size})
                  </button>
                )}
              </div>

              {isLoadingComisiones ? (
                <div className="animate-pulse space-y-3 py-4">
                  {[1, 2, 3].map(i => <div key={i} className="h-10 bg-slate-50 rounded-lg" />)}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[900px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                        <th className="pb-3 w-10">
                          <input type="checkbox" checked={selectedComisiones.size === comisiones.length && comisiones.length > 0} onChange={toggleAllComisiones} className="rounded border-slate-300 text-[#7C3AED] focus:ring-[#7C3AED]" />
                        </th>
                        <th className="pb-3 font-semibold">ID Viaje</th>
                        <th className="pb-3 font-semibold">Cliente</th>
                        <th className="pb-3 font-semibold">Cierre</th>
                        <th className="pb-3 font-semibold text-right">Tarifa</th>
                        <th className="pb-3 font-semibold text-right">Costo</th>
                        <th className="pb-3 font-semibold text-right text-amber-600">Extras</th>
                        <th className="pb-3 font-semibold text-right text-[#7C3AED]">Comisión</th>
                        <th className="pb-3 font-semibold text-center">Pago</th>
                        <th className="pb-3 font-semibold text-right text-slate-400">$/km</th>
                        <th className="pb-3 font-semibold text-right text-slate-400">P&L</th>
                        <th className="pb-3 font-semibold text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comisiones.length === 0 ? (
                        <tr>
                          <td colSpan={12} className="py-8 text-center text-slate-400">No hay comisiones pendientes de conciliar.</td>
                        </tr>
                      ) : (
                        comisiones.map(v => {
                          const pagoColor = v.estatusPago === 'Pagado' ? 'bg-emerald-100 text-emerald-700'
                            : v.estatusPago === 'Parcial' ? 'bg-amber-100 text-amber-700'
                            : v.estatusPago === 'Disputado' ? 'bg-red-100 text-red-700'
                            : 'bg-slate-100 text-slate-500';
                          const extras = (v.costosDemoras ?? 0) + (v.costosAdicionales ?? 0);
                          return (
                            <tr key={v.id} className={`border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors ${v.estatusPago === 'Pagado' ? 'opacity-60' : ''}`}>
                              <td className="py-3">
                                <input type="checkbox" checked={selectedComisiones.has(v.id)} onChange={() => toggleComision(v.id)} className="rounded border-slate-300 text-[#7C3AED] focus:ring-[#7C3AED]" />
                              </td>
                              <td className="py-3">
                                <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{v.id}</span>
                              </td>
                              <td className="py-3 font-bold text-slate-800 text-sm">{v.empresa || v.clienteId}</td>
                              <td className="py-3 text-slate-500 text-xs">{v.fechaCierreFinanciero ? new Date(v.fechaCierreFinanciero).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }) : '—'}</td>
                              <td className="py-3 text-right text-sm font-medium text-slate-600">${(v.tarifaCotizada || 0).toLocaleString('es-MX')}</td>
                              <td className="py-3 text-right text-sm font-medium text-slate-600">${(v.costoTransporte || 0).toLocaleString('es-MX')}</td>
                              <td className="py-3 text-right text-sm">
                                {extras > 0
                                  ? <span className="text-amber-600 font-semibold">${extras.toLocaleString('es-MX')}</span>
                                  : <span className="text-slate-300">—</span>}
                              </td>
                              <td className="py-3 text-right font-bold text-[#7C3AED]">${(v.comisionMorf || 0).toLocaleString('es-MX')}</td>
                              <td className="py-3 text-center">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${pagoColor}`}>
                                  {v.estatusPago ?? 'Pendiente'}
                                </span>
                                {v.fechaPago && (
                                  <p className="text-[10px] text-slate-400 mt-0.5">{new Date(v.fechaPago).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })}</p>
                                )}
                              </td>
                              <td className="py-3 text-right text-xs text-slate-400">
                                {v.costoPorKm ? `$${v.costoPorKm.toFixed(2)}` : '—'}
                              </td>
                              <td className="py-3 text-right">
                                {(v as any).margenReal !== undefined && (v as any).margenReal !== null ? (
                                  <div className="flex flex-col items-end">
                                    <span className={`text-xs font-bold ${(v as any).margenReal >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                      ${(v as any).margenReal.toLocaleString('es-MX')}
                                    </span>
                                    {(v as any).margenRealPct !== null && (
                                      <span className={`text-[10px] ${(v as any).margenRealPct >= 10 ? 'text-emerald-400' : (v as any).margenRealPct >= 5 ? 'text-amber-400' : 'text-red-400'}`}>
                                        {(v as any).margenRealPct}%
                                      </span>
                                    )}
                                  </div>
                                ) : <span className="text-slate-300 text-xs">—</span>}
                              </td>
                              <td className="py-3">
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    onClick={() => handleOpenCostosModal(v)}
                                    className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
                                    title="Registrar costos adicionales"
                                  >
                                    +Costos
                                  </button>
                                  <button
                                    onClick={() => handleOpenPagoModal(v)}
                                    className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                                    title="Registrar pago"
                                  >
                                    Pago
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {comisiones.length > 0 && (
                      <tfoot>
                        <tr className="border-t-2 border-slate-200">
                          <td colSpan={4} className="pt-3 text-xs font-bold text-slate-500 uppercase tracking-wider">Totales seleccionados</td>
                          <td className="pt-3 text-right text-sm font-bold text-slate-700">
                            ${comisiones.filter(v => selectedComisiones.has(v.id)).reduce((s, v) => s + (v.tarifaCotizada ?? 0), 0).toLocaleString('es-MX')}
                          </td>
                          <td className="pt-3 text-right text-sm font-bold text-slate-700">
                            ${comisiones.filter(v => selectedComisiones.has(v.id)).reduce((s, v) => s + (v.costoTransporte ?? 0), 0).toLocaleString('es-MX')}
                          </td>
                          <td className="pt-3 text-right text-sm font-bold text-amber-600">
                            ${comisiones.filter(v => selectedComisiones.has(v.id)).reduce((s, v) => s + (v.costosDemoras ?? 0) + (v.costosAdicionales ?? 0), 0).toLocaleString('es-MX')}
                          </td>
                          <td className="pt-3 text-right text-sm font-bold text-[#7C3AED]">
                            ${comisiones.filter(v => selectedComisiones.has(v.id)).reduce((s, v) => s + (v.comisionMorf ?? 0), 0).toLocaleString('es-MX')}
                          </td>
                          <td colSpan={4} />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
