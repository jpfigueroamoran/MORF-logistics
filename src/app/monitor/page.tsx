"use client";

import { useState, useEffect, type MouseEvent } from 'react';
import {
  LayoutDashboard, FileText, MapPin,
  Map, AlertCircle, Clock, Truck,
  CheckCircle2, Search, X, Send, User, ChevronRight, Activity, Rocket, Loader2,
  Link as LinkIcon, AlertTriangle, LayoutGrid, ClipboardCheck, Square, CheckSquare, LogOut,
} from 'lucide-react';
import { startTrip, getAllViajesOperaciones, updateViajeStatus, attachDocumentos, getSessionInfo, addNotaViaje, getNotasViaje, reportTripException, registrarDatosDespacho, registrarIncidenteEstructurado, registrarPOD, agregarFotoPOD, eliminarFotoPOD, actualizarPesoReal, actualizarSeguro, registrarIntentoEntrega, toggleDocumentoRecibido, registrarArriboTerminal, actualizarKmRuta, checkViajesInactivos, type Viaje, type UserRole, type Nota, type DatosUnidad, type DatosAduanales, type SeguroCarga, type ViajeInactivo } from '@/app/actions/operations';
import { createInvitacionTransportista } from '@/app/actions/invitaciones';
import NotificationBell from '@/components/NotificationBell';
import { clearSession } from '@/app/actions/session';
import { TRIP_STATUSES, ACTIVE_SEQUENCE, TIPOS_INCIDENTE, TIPOS_OPERACION, TIPOS_UNIDAD, DOCS_POR_TIPO_OPERACION, MOTIVOS_NO_ENTREGA, type TripStatus } from '@/lib/tripConstants';
import { Toast, useToast } from '@/components/Toast';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

// ═══════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════

const CHECKLIST_ITEMS = [
  { id: 'fiscal',  label: 'Documentación Fiscal: Carta Porte / Complemento timbrado' },
  { id: 'aduanal', label: 'Despacho Aduanero: DODA / PITA / Boleta de salida validada' },
  { id: 'sellos',  label: 'Seguridad de Carga: Sellos físicos coinciden con los declarados' },
  { id: 'vial',    label: 'Seguridad Vial: Inspección 360° y Chofer con EPP completo' },
  { id: 'gps',     label: 'Telemetría: Señal GPS verificada y transmitiendo' },
] as const;

function formatEtaForDisplay(eta: string | null | undefined): string {
  if (!eta) return '—';
  const d = new Date(eta);
  if (!isNaN(d.getTime())) {
    return d.toLocaleDateString('es-MX', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  return eta;
}

// ═══════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════

export default function MonitorDashboard() {
  const router = useRouter();
  const { toast, showToast, dismissToast } = useToast();

  const handleLogout = async () => {
    await clearSession();
    router.push('/login');
  };

  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [trips, setTrips] = useState<Viaje[]>([]);
  const [isLoadingTrips, setIsLoadingTrips] = useState(true);
  const [selectedTrip, setSelectedTrip] = useState<Viaje | null>(null);
  const [gpsUrl, setGpsUrl] = useState('');
  const [gpsUrlError, setGpsUrlError] = useState<string | null>(null);
  const [isStartingTrip, setIsStartingTrip] = useState(false);
  const [tripStarted, setTripStarted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal form state
  const [newEstatus, setNewEstatus] = useState('');
  const [newEta, setNewEta] = useState('');
  const [newProgreso, setNewProgreso] = useState(0);
  const [newAlerta, setNewAlerta] = useState('');
  const [newCartaPorteUrl, setNewCartaPorteUrl] = useState('');
  const [newGpsDoc, setNewGpsDoc] = useState('');
  const [notaText, setNotaText] = useState('');
  const [notas, setNotas] = useState<Nota[]>([]);
  const [isLoadingNotas, setIsLoadingNotas] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showEntregadoConfirm, setShowEntregadoConfirm] = useState(false);
  const [podValidated, setPodValidated] = useState(false);

  // T2a: Despacho checklist — all must be checked before Iniciar Ruta
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const allChecked = CHECKLIST_ITEMS.every(item => checklist[item.id]);

  // Facturación
  const [newTarifaCotizada, setNewTarifaCotizada] = useState(0);
  const [newCostoTransporte, setNewCostoTransporte] = useState(0);

  // T2b: Incident modal (estructurado)
  const [incidentTrip, setIncidentTrip] = useState<Viaje | null>(null);
  const [incidentText, setIncidentText] = useState('');
  const [incidentTipo, setIncidentTipo] = useState(TIPOS_INCIDENTE[0]);
  const [incidentMinutos, setIncidentMinutos] = useState(0);
  const [isReportingIncident, setIsReportingIncident] = useState(false);

  // Unidad y chofer (para despacho)
  const [despachoPlaca, setDespachoPlaca] = useState('');
  const [despachoNumEco, setDespachoNumEco] = useState('');
  const [despachoTipoUnidad, setDespachoTipoUnidad] = useState(TIPOS_UNIDAD[0]);
  const [despachoChofer, setDespachoChofer] = useState('');
  const [despachoTelChofer, setDespachoTelChofer] = useState('');
  // Datos aduanales (para despacho)
  const [despachoTipoOp, setDespachoTipoOp] = useState(TIPOS_OPERACION[0]);
  const [despachoPedimento, setDespachoPedimento] = useState('');
  const [despachoAgente, setDespachoAgente] = useState('');
  const [despachoSellos, setDespachoSellos] = useState('');

  // POD URL + Fotos
  const [podUrlInput, setPodUrlInput] = useState('');
  const [isSavingPOD, setIsSavingPOD] = useState(false);
  const [fotoPODInput, setFotoPODInput] = useState('');
  const [isSavingFoto, setIsSavingFoto] = useState(false);

  // Peso real
  const [pesoRealInput, setPesoRealInput] = useState(0);
  const [isSavingPeso, setIsSavingPeso] = useState(false);
  const [difPeso, setDifPeso] = useState<number | null>(null);

  // Seguro
  const [seguroForm, setSeguroForm] = useState<SeguroCarga>({ numeroPoliza: '', aseguradora: '', montoAsegurado: 0, vigencia: '' });
  const [isSavingSeguro, setIsSavingSeguro] = useState(false);
  const [showSeguroForm, setShowSeguroForm] = useState(false);

  // Intentos de entrega modal
  const [intentoModal, setIntentoModal] = useState<Viaje | null>(null);
  const [intentoMotivo, setIntentoMotivo] = useState(MOTIVOS_NO_ENTREGA[0]);
  const [isRegistrandoIntento, setIsRegistrandoIntento] = useState(false);

  // KM de ruta
  const [kmRutaInput, setKmRutaInput] = useState(0);
  const [isSavingKm, setIsSavingKm] = useState(false);

  // Arribo terminal
  const [isRegistrandoArribo, setIsRegistrandoArribo] = useState<string | null>(null);

  // Portal transportista
  const [portalCarrierModal, setPortalCarrierModal] = useState<string | null>(null);
  const [carrierEmail, setCarrierEmail] = useState('');
  const [carrierNombre, setCarrierNombre] = useState('');
  const [isSendingCarrier, setIsSendingCarrier] = useState(false);
  const [carrierLinkEnviado, setCarrierLinkEnviado] = useState<string | null>(null);

  // Inactividad de viajes
  const [viajesInactivos, setViajesInactivos] = useState<ViajeInactivo[]>([]);
  const [isCheckingInactividad, setIsCheckingInactividad] = useState(false);

  // T2c: Fleet view
  const [showFleetView, setShowFleetView] = useState(false);

  // Live clock
  const [currentTime, setCurrentTime] = useState(() =>
    new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
  );

  const loadTrips = () => {
    getAllViajesOperaciones().then(result => {
      if (result.success && result.data) setTrips(result.data);
      setIsLoadingTrips(false);
    });
  };

  useEffect(() => {
    getSessionInfo().then(s => setUserRole(s.role));
    loadTrips();
    const interval = setInterval(loadTrips, 30000);
    // Verificar inactividad al cargar y cada 15 min
    const runCheck = () => {
      checkViajesInactivos().then(r => {
        if (r.success && r.data) setViajesInactivos(r.data);
      });
    };
    runCheck();
    const inactividadInterval = setInterval(runCheck, 900000);
    return () => { clearInterval(interval); clearInterval(inactividadInterval); };
  }, []);

  useEffect(() => {
    const tick = () => setCurrentTime(new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }));
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, []);

  const filteredTrips = searchQuery.trim()
    ? trips.filter(t => {
        const q = searchQuery.toLowerCase();
        return (
          t.id.toLowerCase().includes(q) ||
          (t.contenedor ?? '').toLowerCase().includes(q) ||
          (t.empresa ?? '').toLowerCase().includes(q) ||
          t.clienteId.toLowerCase().includes(q) ||
          t.origen.toLowerCase().includes(q) ||
          t.destino.toLowerCase().includes(q)
        );
      })
    : trips;

  const enTransito = filteredTrips.filter(t => t.estatus === 'Iniciando Ruta');
  const entregados = filteredTrips.filter(t => t.estatus === 'Entregado');
  const pendientes = filteredTrips.filter(t => t.estatus !== 'Iniciando Ruta' && t.estatus !== 'Entregado');
  const fleetTrips = enTransito.filter(t => t.cuentaEspejoUrl);

  const handleSelectTrip = (trip: Viaje) => {
    setSelectedTrip(trip);
    setNewEstatus(trip.estatus);
    setNewEta(trip.eta ?? '');
    setNewProgreso(trip.progreso ?? 0);
    setNewAlerta(trip.alerta ?? '');
    setNewCartaPorteUrl(trip.cartaPorteUrl ?? '');
    setNewGpsDoc(trip.cuentaEspejoUrl ?? '');
    setNotas([]);
    setNotaText('');
    setShowEntregadoConfirm(false);
    setPodValidated(false);
    setIsLoadingNotas(true);
    getNotasViaje(trip.id).then(r => {
      if (r.success && r.data) setNotas(r.data);
      setIsLoadingNotas(false);
    });
    setNewTarifaCotizada(trip.tarifaCotizada ?? 0);
    setNewCostoTransporte(trip.costoTransporte ?? 0);
    setGpsUrl('');
    setGpsUrlError(null);
    setTripStarted(trip.estatus === 'Iniciando Ruta');
    // Reset despacho fields (pre-fill if already saved)
    setDespachoPlaca(trip.unidad?.placa ?? '');
    setDespachoNumEco(trip.unidad?.numeroEconomico ?? '');
    setDespachoTipoUnidad((trip.unidad?.tipoUnidad as any) ?? TIPOS_UNIDAD[0]);
    setDespachoChofer(trip.unidad?.nombreChofer ?? '');
    setDespachoTelChofer(trip.unidad?.telefonoChofer ?? '');
    setDespachoTipoOp((trip.datosAduanales?.tipoOperacion as any) ?? TIPOS_OPERACION[0]);
    setDespachoPedimento(trip.datosAduanales?.pedimento ?? '');
    setDespachoAgente(trip.datosAduanales?.agenteAduanal ?? '');
    setDespachoSellos(trip.datosAduanales?.sellosFisicos ?? '');
    setPodUrlInput(trip.podUrl ?? '');
    setFotoPODInput('');
    setPesoRealInput(trip.pesoReal ?? 0);
    setDifPeso(trip.diferenciaPeso ?? null);
    setSeguroForm(trip.seguro ?? { numeroPoliza: '', aseguradora: '', montoAsegurado: 0, vigencia: '' });
    setShowSeguroForm(false);
    setKmRutaInput(trip.kmRuta ?? 0);

    const reset: Record<string, boolean> = {};
    CHECKLIST_ITEMS.forEach(item => { reset[item.id] = false; });
    setChecklist(reset);
  };

  const handleSaveChanges = async () => {
    if (!selectedTrip) return;

    if (newEstatus === 'Entregado' && (!newTarifaCotizada || !newCostoTransporte)) {
      showToast('Para marcar como Entregado debes capturar la tarifa cotizada y el costo de transporte.', 'error');
      return;
    }

    if (newEstatus === 'Entregado' && !showEntregadoConfirm) {
      setShowEntregadoConfirm(true);
      return;
    }

    if (newEstatus === 'Excepción de Entrega') {
      setIsSaving(true);
      const res = await reportTripException(selectedTrip.id, newAlerta || 'Fallo de logística - no especificado');
      if (!res.success) {
        showToast(res.error ?? 'Error al reportar excepción', 'error');
        setIsSaving(false);
        return;
      }
      setTrips(prev => prev.map(t => t.id === selectedTrip.id ? { ...t, estatus: 'Excepción de Entrega', alerta: `EXCEPCIÓN DE ENTREGA: ${newAlerta}` } : t));
      setSelectedTrip(prev => prev ? { ...prev, estatus: 'Excepción de Entrega', alerta: `EXCEPCIÓN DE ENTREGA: ${newAlerta}` } : null);
      showToast('Logística inversa activada.', 'success');
      setIsSaving(false);
      return;
    }

    setIsSaving(true);
    setShowEntregadoConfirm(false);

    const statusResult = await updateViajeStatus(
      selectedTrip.id, newEstatus, newEta, 'administrativo',
      newProgreso, newAlerta.trim() || null,
      newTarifaCotizada || undefined,
      newCostoTransporte || undefined
    );
    if (!statusResult.success) {
      showToast(statusResult.error ?? 'Error al guardar', 'error');
      setIsSaving(false);
      return;
    }

    const gpsChanged = newGpsDoc !== (selectedTrip.cuentaEspejoUrl ?? '');
    const cpChanged = newCartaPorteUrl !== (selectedTrip.cartaPorteUrl ?? '');
    if (gpsChanged || cpChanged) {
      const docsResult = await attachDocumentos(selectedTrip.id, newCartaPorteUrl, newGpsDoc, 'administrativo');
      if (!docsResult.success) {
        showToast(docsResult.error ?? 'Error al guardar documentos', 'error');
        setIsSaving(false);
        return;
      }
    }

    setTrips(prev => prev.map(t =>
      t.id === selectedTrip.id
        ? { ...t, estatus: newEstatus, eta: newEta, progreso: newProgreso, alerta: newAlerta.trim() || null, cartaPorteUrl: newCartaPorteUrl || null, cuentaEspejoUrl: newGpsDoc || null }
        : t
    ));
    setSelectedTrip(prev => prev ? { ...prev, estatus: newEstatus, eta: newEta, progreso: newProgreso, alerta: newAlerta.trim() || null } : null);
    setTripStarted(newEstatus === 'Iniciando Ruta');
    setIsSaving(false);
    showToast('Cambios guardados correctamente.', 'success');
  };

  const handleAddNota = async () => {
    const texto = notaText.trim();
    if (!texto || !selectedTrip) return;
    setNotaText('');
    const result = await addNotaViaje(selectedTrip.id, texto);
    if (result.success && result.nota) {
      setNotas(prev => [result.nota!, ...prev]);
    }
  };

  const handleStartTrip = async () => {
    if (!selectedTrip) return;
    if (!gpsUrl) { setGpsUrlError('Ingresa la URL de la cuenta espejo GPS.'); return; }
    try { new URL(gpsUrl); } catch { setGpsUrlError('URL inválida. Incluye https://'); return; }
    if (!despachoPlaca.trim()) { setGpsUrlError('La placa de la unidad es obligatoria.'); return; }
    if (!despachoChofer.trim()) { setGpsUrlError('El nombre del chofer es obligatorio.'); return; }
    setGpsUrlError(null);
    setIsStartingTrip(true);

    // Guardar datos de unidad y aduanas en Firestore
    await registrarDatosDespacho(
      selectedTrip.id,
      {
        placa: despachoPlaca.trim(),
        numeroEconomico: despachoNumEco.trim() || undefined,
        tipoUnidad: despachoTipoUnidad,
        nombreChofer: despachoChofer.trim(),
        telefonoChofer: despachoTelChofer.trim() || undefined,
      },
      {
        tipoOperacion: despachoTipoOp,
        pedimento: despachoPedimento.trim() || undefined,
        agenteAduanal: despachoAgente.trim() || undefined,
        sellosFisicos: despachoSellos.trim() || undefined,
      }
    );

    const result = await startTrip(selectedTrip.id, gpsUrl, 'administrativo');
    if (result.success) {
      setTripStarted(true);
      setNewEstatus('Iniciando Ruta');
      setNewGpsDoc(gpsUrl);
      setTrips(prev => prev.map(t =>
        t.id === selectedTrip.id ? { ...t, estatus: 'Iniciando Ruta', cuentaEspejoUrl: gpsUrl } : t
      ));
      showToast('Ruta iniciada. Unidad en tránsito.', 'success');
    } else {
      setGpsUrlError(result.error ?? 'Error al iniciar ruta');
    }
    setIsStartingTrip(false);
  };

  const handleRegistrarIntento = async () => {
    if (!intentoModal) return;
    setIsRegistrandoIntento(true);
    const result = await registrarIntentoEntrega(intentoModal.id, intentoMotivo);
    if (result.success) {
      setTrips(prev => prev.map(t =>
        t.id === intentoModal.id
          ? { ...t, estatus: 'Excepción de Entrega', intentosEntrega: (t.intentosEntrega ?? 0) + 1, motivoNoEntrega: intentoMotivo }
          : t
      ));
      showToast(`Intento #${(intentoModal.intentosEntrega ?? 0) + 1} registrado. Cliente notificado.`, 'success');
    } else {
      showToast(result.error ?? 'Error al registrar intento', 'error');
    }
    setIntentoModal(null);
    setIntentoMotivo(MOTIVOS_NO_ENTREGA[0]);
    setIsRegistrandoIntento(false);
  };

  const handleReportIncident = async () => {
    if (!incidentTrip || !incidentText.trim()) return;
    setIsReportingIncident(true);
    const texto = incidentText.trim();

    await registrarIncidenteEstructurado(
      incidentTrip.id,
      incidentTipo,
      texto,
      incidentMinutos,
      incidentTrip.eta ?? '',
      incidentTrip.progreso ?? 0
    );

    const alertaCompleta = `[${incidentTipo}] ${texto}`;
    setTrips(prev => prev.map(t => t.id === incidentTrip.id ? { ...t, alerta: alertaCompleta } : t));
    if (selectedTrip?.id === incidentTrip.id) {
      setNewAlerta(alertaCompleta);
      setSelectedTrip(prev => prev ? { ...prev, alerta: alertaCompleta } : null);
    }

    setIncidentText('');
    setIncidentTipo(TIPOS_INCIDENTE[0]);
    setIncidentMinutos(0);
    setIncidentTrip(null);
    setIsReportingIncident(false);
    showToast('Incidente reportado. Cliente notificado por WhatsApp.', 'success');
  };

  const handleNextStep = async (trip: Viaje, e: MouseEvent) => {
    e.stopPropagation();
    const idx = ACTIVE_SEQUENCE.indexOf(trip.estatus as TripStatus);
    if (idx === -1 || idx >= ACTIVE_SEQUENCE.length - 1) return;
    const nextStatus = ACTIVE_SEQUENCE[idx + 1];

    // Iniciando Ruta → open modal with checklist + GPS
    if (nextStatus === 'Iniciando Ruta') {
      handleSelectTrip(trip);
      return;
    }
    // Entregado → open modal for financial data
    if (nextStatus === 'Entregado') {
      handleSelectTrip(trip);
      showToast('Captura la tarifa y costo antes de marcar como Entregado.', 'error');
      return;
    }

    const result = await updateViajeStatus(trip.id, nextStatus, trip.eta ?? '', 'administrativo');
    if (result.success) {
      setTrips(prev => prev.map(t => t.id === trip.id ? { ...t, estatus: nextStatus } : t));
      showToast(`${trip.id} → ${nextStatus}`, 'success');
    } else {
      showToast(result.error ?? 'Error al avanzar estatus', 'error');
    }
  };

  const TripCard = ({ trip, onReportIncident, onIntentoFallido }: { trip: Viaje; onReportIncident?: (t: Viaje) => void; onIntentoFallido?: (t: Viaje) => void }) => {
    let semaforoColor = 'bg-slate-100 text-slate-500 border-slate-200';
    let semaforoText = '';

    if (trip.datosCartaPorte?.fechaVencimientoDiasLibres) {
      const vencimiento = new Date(trip.datosCartaPorte.fechaVencimientoDiasLibres).getTime();
      const diffDias = Math.ceil((vencimiento - Date.now()) / (1000 * 60 * 60 * 24));

      if (diffDias <= 2) {
        semaforoColor = 'bg-red-50 text-red-700 border-red-200 animate-pulse';
        semaforoText = diffDias < 0 ? `Vencido (${Math.abs(diffDias)}d)` : `${diffDias}d Libres`;
      } else if (diffDias <= 5) {
        semaforoColor = 'bg-amber-50 text-amber-700 border-amber-200';
        semaforoText = `${diffDias}d Libres`;
      } else {
        semaforoColor = 'bg-green-50 text-green-700 border-green-200';
        semaforoText = `${diffDias}d Libres`;
      }
    }

    return (
    <div
      onClick={() => handleSelectTrip(trip)}
      className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-purple-300 transition-all cursor-pointer group"
    >
      <div className="flex justify-between items-start mb-3">
        <span className="text-xs font-bold font-mono text-slate-700 bg-slate-100 px-2 py-1 rounded-md">{trip.id}</span>
        <div className="flex gap-2">
          {semaforoText && (
            <span className={`text-[10px] font-bold px-2 py-1 rounded-full border flex items-center gap-1 ${semaforoColor}`} title="Días libres restantes en puerto">
              <Clock className="w-3 h-3" /> {semaforoText}
            </span>
          )}
          <span className={`text-[10px] font-bold px-2 py-1 rounded-full border flex items-center gap-1 ${trip.tipo === 'Full' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-teal-50 text-teal-700 border-teal-200'}`}>
            <Truck className="w-3 h-3" /> {trip.tipo === 'Full' ? 'FULL' : 'SENC'}
          </span>
        </div>
      </div>
      <h3 className="font-bold text-slate-900 text-sm mb-1">{trip.empresa || trip.clienteId}</h3>
      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-3">
        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span className="truncate">{trip.origen} → {trip.destino}</span>
      </div>

      {trip.alerta && (
        <div className="mb-3 flex items-center gap-1.5 bg-amber-50 text-amber-700 text-[10px] font-bold px-2 py-1 rounded-md border border-amber-200">
          <AlertCircle className="w-3 h-3" /> {trip.alerta}
        </div>
      )}

      <div className="pt-3 border-t border-slate-100 mt-2 space-y-2">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Clock className="w-3.5 h-3.5 text-purple-500" />
            {formatEtaForDisplay(trip.eta)}
          </div>
          <div className="flex items-center gap-2">
            {/* Arribo a terminal */}
            {['Cita Registrada', 'En espera de carga', 'Cargado', 'Camino a Recinto Fiscal'].includes(trip.estatus) && !trip.fechaArriboTerminal && (
              <button
                onClick={async e => {
                  e.stopPropagation();
                  setIsRegistrandoArribo(trip.id);
                  const r = await registrarArriboTerminal(trip.id);
                  if (r.success) {
                    setTrips(prev => prev.map(t => t.id === trip.id ? { ...t, fechaArriboTerminal: new Date().toISOString() } : t));
                    showToast(`Arribo registrado — ${trip.id}`, 'success');
                  }
                  setIsRegistrandoArribo(null);
                }}
                disabled={isRegistrandoArribo === trip.id}
                className="flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-md bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 transition-colors disabled:opacity-50"
              >
                {isRegistrandoArribo === trip.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <MapPin className="w-3 h-3" />} Arribo
              </button>
            )}
            {trip.fechaArriboTerminal && !['Liberado','Iniciando Ruta','Entregado'].includes(trip.estatus) && (
              <span className="text-[10px] font-bold px-2 py-1 rounded-md bg-blue-50 text-blue-500 border border-blue-200 flex items-center gap-0.5">
                <MapPin className="w-3 h-3" />En terminal
              </span>
            )}
            {onIntentoFallido && trip.estatus === 'Excepción de Entrega' && (
              <button
                onClick={e => { e.stopPropagation(); onIntentoFallido(trip); }}
                className="flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-md bg-orange-50 text-orange-600 border border-orange-200 hover:bg-orange-100 transition-colors"
              >
                <AlertTriangle className="w-3 h-3" /> Intento
              </button>
            )}
            {onReportIncident && (
              <button
                onClick={e => { e.stopPropagation(); onReportIncident(trip); }}
                className="flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-md bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
              >
                <AlertTriangle className="w-3 h-3" /> Incidente
              </button>
            )}
            <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-purple-600 transition-colors" />
          </div>
        </div>
        {/* Siguiente Paso — not shown for Entregado/Cancelado */}
        {trip.estatus !== 'Entregado' && trip.estatus !== 'Cancelado' && (() => {
          const idx = ACTIVE_SEQUENCE.indexOf(trip.estatus as TripStatus);
          const next = idx >= 0 && idx < ACTIVE_SEQUENCE.length - 1 ? ACTIVE_SEQUENCE[idx + 1] : null;
          if (!next) return null;
          const isDespacho = next === 'Iniciando Ruta';
          return (
            <button
              onClick={e => handleNextStep(trip, e)}
              className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-[11px] font-bold transition-colors ${
                isDespacho
                  ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm'
                  : 'bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200'
              }`}
            >
              {isDespacho ? <><Activity className="w-3 h-3" /> Iniciar Despacho</> : <><ChevronRight className="w-3 h-3" /> {next}</>}
            </button>
          );
        })()}
      </div>
    </div>
    );
  };

  return (
    <div className="flex h-screen bg-slate-50 font-sans overflow-hidden">

      {toast && <Toast message={toast.message} type={toast.type} onDismiss={dismissToast} />}

      {/* T2b: INCIDENT MODAL */}
      {incidentTrip && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-red-100 bg-red-50">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <h2 className="font-bold text-red-900">Reportar Incidente</h2>
              </div>
              <button onClick={() => { setIncidentTrip(null); setIncidentText(''); }} className="p-1.5 rounded-lg hover:bg-red-100 text-red-400 hover:text-red-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <p className="text-sm text-slate-500">
                Viaje <span className="font-semibold text-slate-700">{incidentTrip.id}</span> — {incidentTrip.origen} → {incidentTrip.destino}
              </p>
              <p className="text-xs text-slate-400 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Al guardar, el campo de alerta se actualiza y el cliente recibe notificación automática por WhatsApp.
              </p>
              {/* Tipo de incidente */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Tipo de incidente</label>
                <select
                  value={incidentTipo}
                  onChange={e => setIncidentTipo(e.target.value as any)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-400 bg-white"
                >
                  {TIPOS_INCIDENTE.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              {/* Descripción */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Descripción</label>
                <textarea
                  value={incidentText}
                  onChange={e => setIncidentText(e.target.value)}
                  placeholder="Ej. Retén en Autopista Siglo XXI, inspección SICT en curso..."
                  rows={3}
                  className="w-full px-4 py-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-400 resize-none"
                />
              </div>
              {/* Retraso estimado */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                  Retraso estimado <span className="text-slate-400 normal-case font-normal">(min · 0 = sin cambio de ETA)</span>
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    step={15}
                    value={incidentMinutos}
                    onChange={e => setIncidentMinutos(Number(e.target.value))}
                    className="w-28 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-400"
                  />
                  {incidentMinutos > 0 && (
                    <span className="text-xs text-amber-600 font-semibold bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg">
                      ETA se ajustará +{incidentMinutos} min
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={handleReportIncident}
                disabled={isReportingIncident || !incidentText.trim()}
                className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {isReportingIncident ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Reportando...</>
                ) : (
                  <><AlertTriangle className="w-4 h-4" /> Reportar y Notificar Cliente</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: INTENTO DE ENTREGA FALLIDO */}
      {intentoModal && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-orange-100 bg-orange-50">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-orange-600" />
                <h2 className="font-bold text-orange-900">Registrar Intento Fallido</h2>
              </div>
              <button onClick={() => setIntentoModal(null)} className="p-1.5 rounded-lg hover:bg-orange-100 text-orange-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm">
                <span className="font-mono font-bold text-slate-700">{intentoModal.id}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-500">{intentoModal.origen} → {intentoModal.destino}</span>
                {(intentoModal.intentosEntrega ?? 0) > 0 && (
                  <span className="ml-auto text-xs font-bold bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full">
                    Intento #{(intentoModal.intentosEntrega ?? 0) + 1}
                  </span>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Motivo de no entrega</label>
                <select
                  value={intentoMotivo}
                  onChange={e => setIntentoMotivo(e.target.value as any)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
                >
                  {MOTIVOS_NO_ENTREGA.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <p className="text-xs text-slate-400 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2">
                Se registrará el intento en bitácora, se activará alerta al cliente y el viaje pasará a Excepción de Entrega.
              </p>
              <button
                onClick={handleRegistrarIntento}
                disabled={isRegistrandoIntento}
                className="w-full bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {isRegistrandoIntento
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Registrando...</>
                  : <><AlertTriangle className="w-4 h-4" /> Registrar Intento Fallido</>
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: PORTAL TRANSPORTISTA */}
      {portalCarrierModal && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-slate-700" />
                <h2 className="font-bold text-slate-900">Portal Transportista</h2>
              </div>
              <button onClick={() => { setPortalCarrierModal(null); setCarrierLinkEnviado(null); setCarrierEmail(''); setCarrierNombre(''); }} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              {carrierLinkEnviado ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <p className="text-sm font-semibold text-emerald-800">Link enviado por correo al transportista.</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono text-xs text-slate-600 break-all select-all">
                    {`https://morf-logistics.vercel.app/portal/${carrierLinkEnviado}`}
                  </div>
                  <button onClick={() => { navigator.clipboard.writeText(`https://morf-logistics.vercel.app/portal/${carrierLinkEnviado}`); showToast('Link copiado.', 'success'); }}
                    className="w-full py-2.5 border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-colors text-sm">
                    Copiar link
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-sm text-slate-600">Genera un portal de 7 días para que el transportista vea el expediente completo y confirme la entrega física.</p>
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1.5">Correo del transportista</label>
                      <input type="email" value={carrierEmail} onChange={e => setCarrierEmail(e.target.value)}
                        placeholder="ops@transportista.com"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1.5">Nombre / Empresa</label>
                      <input type="text" value={carrierNombre} onChange={e => setCarrierNombre(e.target.value)}
                        placeholder="Transportes García SA"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" />
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      if (!carrierEmail.trim() || !carrierNombre.trim() || !portalCarrierModal) return;
                      setIsSendingCarrier(true);
                      const r = await createInvitacionTransportista(portalCarrierModal, carrierEmail.trim(), carrierNombre.trim());
                      setIsSendingCarrier(false);
                      if (r.success && r.token) { setCarrierLinkEnviado(r.token); }
                      else { showToast(r.error ?? 'Error al generar link.', 'error'); }
                    }}
                    disabled={isSendingCarrier || !carrierEmail.trim() || !carrierNombre.trim()}
                    className="w-full bg-slate-900 hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm"
                  >
                    {isSendingCarrier ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Generar y enviar portal
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* T2c: FLEET VIEW OVERLAY */}
      {showFleetView && (
        <div className="fixed inset-0 z-[60] bg-slate-900 flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 shrink-0">
            <h2 className="text-white font-bold text-lg flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-teal-400" />
              Vista de Flota
              <span className="text-sm font-normal text-slate-400 ml-1">{fleetTrips.length} unidad{fleetTrips.length !== 1 ? 'es' : ''} con GPS activo</span>
            </h2>
            <button onClick={() => setShowFleetView(false)} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>
          {fleetTrips.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500 gap-3">
              <Map className="w-12 h-12 opacity-30" />
              <p>No hay unidades en tránsito con GPS activo</p>
              <p className="text-xs text-slate-600">Inicia el despacho de una unidad para ver su telemetría aquí</p>
            </div>
          ) : (
            <div className={`flex-1 grid gap-3 p-4 overflow-hidden ${
              fleetTrips.length === 1 ? 'grid-cols-1' :
              fleetTrips.length <= 2 ? 'grid-cols-2' :
              'grid-cols-2 xl:grid-cols-3'
            }`}>
              {fleetTrips.map(t => (
                <div key={t.id} className="relative rounded-xl overflow-hidden border border-slate-700 bg-slate-800 flex flex-col">
                  <div className="px-4 py-2 flex items-center justify-between bg-slate-800 border-b border-slate-700 shrink-0">
                    <span className="text-xs font-bold font-mono text-white">{t.id}</span>
                    <span className="text-xs text-slate-400 truncate ml-2">{t.empresa || t.clienteId} · {t.origen} → {t.destino}</span>
                  </div>
                  <iframe
                    src={t.cuentaEspejoUrl!}
                    title={`GPS ${t.id}`}
                    className="flex-1 w-full border-0"
                    style={{ minHeight: 180 }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SIDEBAR */}
      <aside className="w-20 md:w-64 bg-slate-900 text-slate-300 flex flex-col transition-all duration-300 shrink-0 border-r border-slate-800 shadow-2xl z-20">
        <div className="h-20 flex items-center justify-center md:justify-start md:px-8 border-b border-slate-800">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg">M</div>
          <span className="ml-3 font-montserrat font-bold text-white text-xl hidden md:block tracking-tight">MORF <span className="text-purple-400 font-medium">C4</span></span>
        </div>

        <nav className="flex-1 py-8 px-4 space-y-2">
          <div className="flex items-center justify-center md:justify-start gap-3 px-3 py-3 rounded-xl bg-purple-600/20 text-purple-400 font-semibold">
            <LayoutDashboard className="w-5 h-5" />
            <span className="hidden md:block text-sm">Tablero Activo</span>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-center md:justify-start gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
              <User className="w-5 h-5 text-slate-400" />
            </div>
            <div className="hidden md:block overflow-hidden">
              <p className="text-sm font-bold text-white truncate">Centro de Despacho</p>
              <p className="text-xs text-slate-500 truncate">{currentTime} hrs</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center md:justify-start gap-2 px-3 py-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-900/20 transition-all text-sm font-medium"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden md:block">Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">

        <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 z-10">
          <div className="relative w-full max-w-md hidden sm:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar contenedor, viaje o cliente..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
            />
          </div>
          <h2 className="sm:hidden font-bold text-slate-800">Tablero C4</h2>
          <div className="flex items-center gap-3">
            <NotificationBell variant="dark" />
            <button
              onClick={() => setShowFleetView(true)}
              className={`hidden sm:flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-full transition-colors border ${
                fleetTrips.length > 0
                  ? 'bg-teal-50 border-teal-200 text-teal-700 hover:bg-teal-100'
                  : 'bg-slate-50 border-slate-200 text-slate-400 cursor-default'
              }`}
            >
              <LayoutGrid className="w-4 h-4" /> Vista de Flota
              {fleetTrips.length > 0 && (
                <span className="bg-teal-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">{fleetTrips.length}</span>
              )}
            </button>
            {userRole === 'admin' && (
              <Link
                href="/admin"
                className="hidden sm:flex items-center gap-2 bg-slate-900 hover:bg-black text-white text-sm font-semibold px-4 py-2 rounded-full transition-colors shadow-sm"
              >
                <LayoutDashboard className="w-4 h-4" /> Admin
              </Link>
            )}
          </div>
        </header>

        {/* BANNER: Días libres críticos */}
        {(() => {
          const criticos = trips.filter(t => {
            if (t.estatus === 'Entregado' || t.estatus === 'Cancelado') return false;
            const fecha = t.datosCartaPorte?.fechaVencimientoDiasLibres;
            if (!fecha) return false;
            return Math.ceil((new Date(fecha).getTime() - Date.now()) / 86400000) <= 2;
          });
          if (criticos.length === 0) return null;
          return (
            <div className="mx-6 mt-3 mb-0 bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center gap-3 animate-pulse">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span className="text-sm font-bold text-red-800">
                {criticos.length} viaje{criticos.length > 1 ? 's' : ''} con días libres críticos (≤2d):
              </span>
              <div className="flex flex-wrap gap-2">
                {criticos.map(t => {
                  const dias = Math.ceil((new Date(t.datosCartaPorte.fechaVencimientoDiasLibres).getTime() - Date.now()) / 86400000);
                  return (
                    <button
                      key={t.id}
                      onClick={() => handleSelectTrip(t)}
                      className="text-xs font-bold bg-red-100 text-red-700 border border-red-300 px-2 py-0.5 rounded-full hover:bg-red-200 transition-colors"
                    >
                      {t.id} · {dias < 0 ? 'VENCIDO' : `${dias}d`}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* BANNER: Viajes inactivos */}
        {viajesInactivos.length > 0 && (
          <div className="mx-6 mt-2 mb-0 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <span className="text-sm font-bold text-amber-800 block mb-1.5">
                {viajesInactivos.length} viaje{viajesInactivos.length > 1 ? 's' : ''} sin actualizar por más tiempo del esperado:
              </span>
              <div className="flex flex-wrap gap-2">
                {viajesInactivos.map(v => (
                  <button
                    key={v.id}
                    onClick={() => { const t = trips.find(x => x.id === v.id); if (t) handleSelectTrip(t); }}
                    className="text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded-full hover:bg-amber-200 transition-colors"
                    title={`${v.estatus} · ${v.horasSinActualizar}h sin actualizar (umbral: ${v.umbralHoras}h)`}
                  >
                    {v.id} · {v.horasSinActualizar}h
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => {
                setIsCheckingInactividad(true);
                checkViajesInactivos().then(r => {
                  if (r.success && r.data) setViajesInactivos(r.data);
                  setIsCheckingInactividad(false);
                });
              }}
              disabled={isCheckingInactividad}
              className="shrink-0 text-amber-600 hover:text-amber-800 transition-colors"
              title="Actualizar verificación"
            >
              <Clock className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Tablero Kanban */}
        <div className="flex-1 overflow-x-auto overflow-y-hidden p-6">
          <div className="flex gap-6 h-full min-w-[800px]">

            {/* Asignación Pendiente */}
            <div className="flex-1 flex flex-col bg-slate-100/50 rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-4 px-2">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span> Puerto / Pre-Despacho
                </h3>
                <span className="bg-slate-200 text-slate-600 text-xs font-bold px-2 py-0.5 rounded-full">{pendientes.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
                {isLoadingTrips ? (
                  <div className="animate-pulse space-y-3">
                    {[1, 2].map(i => <div key={i} className="bg-white rounded-xl h-24 border border-slate-200" />)}
                  </div>
                ) : pendientes.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-32 text-slate-300 gap-2">
                    <Truck className="w-8 h-8" />
                    <p className="text-xs font-medium">Sin viajes pendientes</p>
                  </div>
                ) : pendientes.map(t => <TripCard key={t.id} trip={t} onIntentoFallido={t.estatus === 'Excepción de Entrega' ? trip => setIntentoModal(trip) : undefined} />)}
              </div>
            </div>

            {/* En Tránsito */}
            <div className="flex-1 flex flex-col bg-purple-50/30 rounded-2xl border border-purple-100 p-4">
              <div className="flex items-center justify-between mb-4 px-2">
                <h3 className="font-bold text-purple-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500 animate-pulse"></span> Iniciando Ruta
                </h3>
                <span className="bg-purple-200 text-purple-800 text-xs font-bold px-2 py-0.5 rounded-full">{enTransito.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
                {isLoadingTrips ? (
                  <div className="animate-pulse space-y-3">
                    {[1].map(i => <div key={i} className="bg-white rounded-xl h-24 border border-purple-100" />)}
                  </div>
                ) : enTransito.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-32 text-purple-200 gap-2">
                    <Truck className="w-8 h-8" />
                    <p className="text-xs font-medium text-purple-300">Sin unidades en tránsito</p>
                  </div>
                ) : enTransito.map(t => (
                  <TripCard key={t.id} trip={t} onReportIncident={trip => setIncidentTrip(trip)} />
                ))}
              </div>
            </div>

            {/* Entregados */}
            <div className="flex-1 flex flex-col bg-teal-50/30 rounded-2xl border border-teal-100 p-4">
              <div className="flex items-center justify-between mb-4 px-2">
                <h3 className="font-bold text-teal-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-500"></span> Entregados
                </h3>
                <span className="bg-teal-200 text-teal-800 text-xs font-bold px-2 py-0.5 rounded-full">{entregados.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
                {isLoadingTrips ? null : entregados.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-32 text-teal-200 gap-2">
                    <CheckCircle2 className="w-8 h-8" />
                    <p className="text-xs font-medium text-teal-300">Sin entregas aún</p>
                  </div>
                ) : entregados.map(t => <TripCard key={t.id} trip={t} />)}
              </div>
            </div>

          </div>
        </div>

        {/* MODAL OPERATIVO */}
        <div className={`fixed inset-y-0 right-0 w-full max-w-md bg-white shadow-2xl border-l border-slate-200 transform transition-transform duration-300 ease-in-out z-50 flex flex-col ${selectedTrip ? 'translate-x-0' : 'translate-x-full'}`}>
          {selectedTrip && (
            <>
              <div className="h-20 px-6 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
                <div>
                  <h2 className="font-bold text-lg text-slate-900">{selectedTrip.id}</h2>
                  <p className="text-xs text-slate-500 font-medium">{selectedTrip.empresa || selectedTrip.clienteId}</p>
                </div>
                <button
                  onClick={() => setSelectedTrip(null)}
                  className="p-2 bg-white border border-slate-200 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8">

                {/* Estatus Operativo */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <LayoutDashboard className="w-4 h-4" /> Estatus Operativo
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Estatus Actual</label>
                      <select
                        value={newEstatus}
                        onChange={e => { setNewEstatus(e.target.value); setShowEntregadoConfirm(false); }}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all"
                      >
                        {TRIP_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">ETA (Llegada Estimada)</label>
                      <div className="relative">
                        <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="datetime-local"
                          value={newEta}
                          onChange={e => setNewEta(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Progreso de Ruta — <span className="text-purple-600 font-bold">{newProgreso}%</span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={newProgreso}
                        onChange={e => setNewProgreso(Number(e.target.value))}
                        className="w-full accent-purple-600"
                      />
                      <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                        <span>0%</span><span>50%</span><span>100%</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Alerta <span className="text-slate-400 font-normal">(dejar vacío para quitar)</span>
                      </label>
                      <input
                        type="text"
                        value={newAlerta}
                        onChange={e => setNewAlerta(e.target.value)}
                        placeholder="Ej: Retraso en aduana, ETA ajustado..."
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none transition-all"
                      />
                    </div>
                  </div>
                </section>

                {/* Documentación */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Documentación
                  </h3>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-slate-700 mb-1">URL Carta Porte (PDF)</label>
                    <div className="relative">
                      <LinkIcon className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="url"
                        value={newCartaPorteUrl}
                        onChange={e => setNewCartaPorteUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Link Cuenta Espejo (GPS)</label>
                    <div className="relative">
                      <Map className="w-4 h-4 text-teal-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="url"
                        value={newGpsDoc}
                        onChange={e => setNewGpsDoc(e.target.value)}
                        placeholder="https://gps..."
                        className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all"
                      />
                    </div>
                  </div>
                </section>

                {/* Datos de Facturación */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-amber-500" /> Datos de Facturación
                    {newEstatus === 'Entregado' && (
                      <span className="ml-auto text-[10px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                        Requerido para Entregado
                      </span>
                    )}
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Tarifa Cotizada <span className="text-slate-400">(MXN)</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">$</span>
                        <input
                          type="number"
                          min={0}
                          value={newTarifaCotizada || ''}
                          onChange={e => setNewTarifaCotizada(Number(e.target.value))}
                          placeholder="0"
                          className={`w-full pl-7 pr-3 py-2 bg-white border rounded-lg text-sm text-slate-900 outline-none transition-all ${
                            newEstatus === 'Entregado' && !newTarifaCotizada
                              ? 'border-amber-400 focus:ring-2 focus:ring-amber-300'
                              : 'border-slate-300 focus:ring-2 focus:ring-purple-500 focus:border-purple-500'
                          }`}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Costo Transporte <span className="text-slate-400">(MXN)</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">$</span>
                        <input
                          type="number"
                          min={0}
                          value={newCostoTransporte || ''}
                          onChange={e => setNewCostoTransporte(Number(e.target.value))}
                          placeholder="0"
                          className={`w-full pl-7 pr-3 py-2 bg-white border rounded-lg text-sm text-slate-900 outline-none transition-all ${
                            newEstatus === 'Entregado' && !newCostoTransporte
                              ? 'border-amber-400 focus:ring-2 focus:ring-amber-300'
                              : 'border-slate-300 focus:ring-2 focus:ring-purple-500 focus:border-purple-500'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                  {newTarifaCotizada > 0 && newCostoTransporte > 0 && (
                    <p className={`text-xs font-semibold mt-2 ${newTarifaCotizada - newCostoTransporte >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                      Utilidad MORF: ${(newTarifaCotizada - newCostoTransporte).toLocaleString('es-MX')} MXN
                    </p>
                  )}
                </section>

                {/* Control de Salida */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Rocket className="w-4 h-4 text-teal-500" /> Control de Salida
                  </h3>

                  {tripStarted ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 bg-teal-50 border border-teal-200 text-teal-700 px-4 py-3 rounded-xl font-semibold text-sm">
                        <CheckCircle2 className="w-5 h-5" /> Ruta iniciada — unidad en tránsito
                      </div>
                      {selectedTrip?.unidad && (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                          <p className="font-bold text-slate-600 uppercase tracking-wider mb-2">Unidad despachada</p>
                          <div className="grid grid-cols-2 gap-1 text-slate-700">
                            <span className="text-slate-400">Placa</span><span className="font-semibold">{selectedTrip.unidad.placa}</span>
                            {selectedTrip.unidad.numeroEconomico && <><span className="text-slate-400">Eco.</span><span className="font-semibold">{selectedTrip.unidad.numeroEconomico}</span></>}
                            <span className="text-slate-400">Tipo</span><span className="font-semibold">{selectedTrip.unidad.tipoUnidad ?? '—'}</span>
                            <span className="text-slate-400">Chofer</span><span className="font-semibold">{selectedTrip.unidad.nombreChofer}</span>
                            {selectedTrip.unidad.telefonoChofer && <><span className="text-slate-400">Tel.</span><span className="font-semibold">{selectedTrip.unidad.telefonoChofer}</span></>}
                          </div>
                        </div>
                      )}
                      {/* POD URL */}
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">URL Prueba de Entrega (POD)</label>
                        <div className="flex gap-2">
                          <input
                            type="url"
                            value={podUrlInput}
                            onChange={e => setPodUrlInput(e.target.value)}
                            placeholder="https://drive.google.com/..."
                            className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400"
                          />
                          <button
                            onClick={async () => {
                              if (!selectedTrip || !podUrlInput.trim()) return;
                              setIsSavingPOD(true);
                              const r = await registrarPOD(selectedTrip.id, podUrlInput.trim());
                              if (r.success) {
                                setTrips(prev => prev.map(t => t.id === selectedTrip.id ? { ...t, podUrl: podUrlInput.trim() } : t));
                                showToast('POD guardado.', 'success');
                              } else showToast(r.error ?? 'Error al guardar POD', 'error');
                              setIsSavingPOD(false);
                            }}
                            disabled={isSavingPOD || !podUrlInput.trim()}
                            className="bg-slate-900 text-white text-xs font-bold px-3 py-2 rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors"
                          >
                            {isSavingPOD ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Guardar'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* GPS URL */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          URL de Rastreo (Cuenta Espejo GPS)
                        </label>
                        <div className="relative">
                          <Map className="w-4 h-4 text-teal-500 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="url"
                            value={gpsUrl}
                            onChange={e => { setGpsUrl(e.target.value); setGpsUrlError(null); }}
                            placeholder="https://beyondgps.com/share/..."
                            className={`w-full pl-9 pr-3 py-2.5 bg-white border rounded-lg text-sm text-slate-900 outline-none transition-all ${
                              gpsUrlError ? 'border-red-300 focus:ring-red-300' : 'border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500'
                            }`}
                          />
                        </div>
                        {gpsUrlError && (
                          <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" /> {gpsUrlError}
                          </p>
                        )}
                      </div>

                      {/* Datos de Unidad y Chofer */}
                      <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
                        <p className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-2">
                          <Truck className="w-3.5 h-3.5 text-purple-500" /> Unidad y Chofer
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Placa <span className="text-red-400">*</span></label>
                            <input type="text" value={despachoPlaca} onChange={e => setDespachoPlaca(e.target.value.toUpperCase())}
                              placeholder="ABC-123-D" className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Núm. Económico</label>
                            <input type="text" value={despachoNumEco} onChange={e => setDespachoNumEco(e.target.value)}
                              placeholder="U-042" className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400" />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Tipo de Unidad</label>
                          <select value={despachoTipoUnidad} onChange={e => setDespachoTipoUnidad(e.target.value as any)}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white">
                            {TIPOS_UNIDAD.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Chofer <span className="text-red-400">*</span></label>
                            <input type="text" value={despachoChofer} onChange={e => setDespachoChofer(e.target.value)}
                              placeholder="Juan Pérez" className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Tel. Chofer</label>
                            <input type="tel" value={despachoTelChofer} onChange={e => setDespachoTelChofer(e.target.value)}
                              placeholder="331 234 5678" className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400" />
                          </div>
                        </div>
                      </div>

                      {/* Datos Aduanales */}
                      <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
                        <p className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-amber-500" /> Datos Aduanales
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Tipo Operación</label>
                            <select value={despachoTipoOp} onChange={e => setDespachoTipoOp(e.target.value as any)}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white">
                              {TIPOS_OPERACION.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Pedimento</label>
                            <input type="text" value={despachoPedimento} onChange={e => setDespachoPedimento(e.target.value)}
                              placeholder="26 24 3560 0012345" className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400" />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Agente Aduanal</label>
                            <input type="text" value={despachoAgente} onChange={e => setDespachoAgente(e.target.value)}
                              placeholder="Despachos SA" className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Sellos Físicos</label>
                            <input type="text" value={despachoSellos} onChange={e => setDespachoSellos(e.target.value)}
                              placeholder="M-45678" className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400" />
                          </div>
                        </div>
                      </div>

                      {/* Checklist de Despacho */}
                      <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <ClipboardCheck className="w-4 h-4 text-slate-500" />
                          <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Checklist de Despacho</p>
                          <span className="ml-auto text-xs font-semibold text-slate-400">
                            {CHECKLIST_ITEMS.filter(i => checklist[i.id]).length}/{CHECKLIST_ITEMS.length}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {CHECKLIST_ITEMS.map(item => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setChecklist(prev => ({ ...prev, [item.id]: !prev[item.id] }))}
                              className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg text-left transition-colors ${
                                checklist[item.id] ? 'bg-teal-50 border border-teal-200' : 'bg-white border border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              {checklist[item.id]
                                ? <CheckSquare className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                                : <Square className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
                              }
                              <span className={`text-xs font-medium leading-snug ${checklist[item.id] ? 'text-teal-800 line-through opacity-70' : 'text-slate-700'}`}>
                                {item.label}
                              </span>
                            </button>
                          ))}
                        </div>
                        {!allChecked && (
                          <p className="text-xs text-slate-400 mt-3 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" /> Confirma todos los puntos para habilitar el despacho.
                          </p>
                        )}
                      </div>

                      <button
                        onClick={handleStartTrip}
                        disabled={isStartingTrip || !allChecked}
                        className="w-full bg-[#14B8A6] hover:bg-teal-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 shadow-md shadow-teal-500/20"
                      >
                        {isStartingTrip ? (
                          <><Loader2 className="w-5 h-5 animate-spin" /> Iniciando Despacho...</>
                        ) : (
                          <><Rocket className="w-5 h-5" /> Iniciar Ruta y Despacho</>
                        )}
                      </button>
                    </div>
                  )}
                </section>

                {/* ETA — Historial de cambios */}
                {selectedTrip?.historialETA && selectedTrip.historialETA.length > 0 && (
                  <section>
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <Clock className="w-4 h-4" /> Historial de ETA
                      {selectedTrip.etaOriginal && (
                        <span className="ml-auto text-[10px] font-semibold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                          Original: {formatEtaForDisplay(selectedTrip.etaOriginal)}
                        </span>
                      )}
                    </h3>
                    <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                      {selectedTrip.historialETA.map((h, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                          <Clock className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <span className="text-slate-400">{h.fechaCambio ? new Date(h.fechaCambio).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}</span>
                            <span className="mx-1 text-slate-300">·</span>
                            <span className="line-through text-slate-300">{formatEtaForDisplay(h.etaAnterior)}</span>
                            <span className="mx-1">→</span>
                            <span className="font-semibold text-purple-600">{formatEtaForDisplay(h.etaNueva)}</span>
                          </div>
                          <span className="text-slate-400 shrink-0">{h.autor}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* ─── Peso Real vs. Declarado ─── */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-blue-400" /> Peso Real vs. Declarado
                  </h3>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    {selectedTrip?.datosCartaPorte?.carga?.pesoBruto && (
                      <p className="text-xs text-slate-500">Declarado por cliente: <span className="font-bold text-slate-700">{selectedTrip.datosCartaPorte.carga.pesoBruto} ton</span></p>
                    )}
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          value={pesoRealInput || ''}
                          onChange={e => setPesoRealInput(Number(e.target.value))}
                          placeholder="Peso en báscula (ton)"
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
                        />
                      </div>
                      <button
                        onClick={async () => {
                          if (!selectedTrip || !pesoRealInput) return;
                          setIsSavingPeso(true);
                          const r = await actualizarPesoReal(selectedTrip.id, pesoRealInput);
                          if (r.success) {
                            setDifPeso(r.diferenciaPeso ?? null);
                            setTrips(prev => prev.map(t => t.id === selectedTrip.id ? { ...t, pesoReal: pesoRealInput, diferenciaPeso: r.diferenciaPeso } : t));
                            showToast('Peso real guardado.', 'success');
                          } else showToast(r.error ?? 'Error', 'error');
                          setIsSavingPeso(false);
                        }}
                        disabled={isSavingPeso || !pesoRealInput}
                        className="bg-blue-600 text-white text-xs font-bold px-3 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors"
                      >
                        {isSavingPeso ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Guardar'}
                      </button>
                    </div>
                    {difPeso !== null && (
                      <div className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-2 ${Math.abs(difPeso) > (selectedTrip?.datosCartaPorte?.carga?.pesoBruto ?? 0) * 0.05 ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                        {difPeso >= 0 ? '▲' : '▼'} Diferencia: {difPeso > 0 ? '+' : ''}{difPeso.toFixed(2)} ton
                        {Math.abs(difPeso) > (selectedTrip?.datosCartaPorte?.carga?.pesoBruto ?? 0) * 0.05 && ' ⚠ Supera 5% — revisar factura'}
                      </div>
                    )}
                  </div>
                </section>

                {/* ─── Seguro de Carga ─── */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2 cursor-pointer" onClick={() => setShowSeguroForm(v => !v)}>
                    <FileText className="w-4 h-4 text-indigo-400" /> Seguro de Carga
                    {selectedTrip?.seguro
                      ? <span className="ml-auto text-[10px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-200 px-2 py-0.5 rounded-full">{selectedTrip.seguro.aseguradora} · {selectedTrip.seguro.numeroPoliza}</span>
                      : <span className="ml-auto text-[10px] text-slate-400">Sin registro · clic para agregar</span>}
                  </h3>
                  {showSeguroForm && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Aseguradora</label>
                          <input type="text" value={seguroForm.aseguradora} onChange={e => setSeguroForm(f => ({ ...f, aseguradora: e.target.value }))}
                            placeholder="AXA, GNP..." className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">No. Póliza</label>
                          <input type="text" value={seguroForm.numeroPoliza} onChange={e => setSeguroForm(f => ({ ...f, numeroPoliza: e.target.value }))}
                            placeholder="POL-12345" className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Monto asegurado (MXN)</label>
                          <input type="number" min={0} value={seguroForm.montoAsegurado || ''} onChange={e => setSeguroForm(f => ({ ...f, montoAsegurado: Number(e.target.value) }))}
                            placeholder="0" className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Vigencia</label>
                          <input type="date" value={seguroForm.vigencia} onChange={e => setSeguroForm(f => ({ ...f, vigencia: e.target.value }))}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          if (!selectedTrip || !seguroForm.numeroPoliza || !seguroForm.aseguradora) return;
                          setIsSavingSeguro(true);
                          const r = await actualizarSeguro(selectedTrip.id, seguroForm);
                          if (r.success) {
                            setTrips(prev => prev.map(t => t.id === selectedTrip.id ? { ...t, seguro: seguroForm } : t));
                            setShowSeguroForm(false);
                            showToast('Seguro guardado.', 'success');
                          } else showToast(r.error ?? 'Error', 'error');
                          setIsSavingSeguro(false);
                        }}
                        disabled={isSavingSeguro || !seguroForm.numeroPoliza || !seguroForm.aseguradora}
                        className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold py-2 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                      >
                        {isSavingSeguro ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Guardar Seguro
                      </button>
                    </div>
                  )}
                </section>

                {/* ─── Documentos por Tipo de Operación ─── */}
                {selectedTrip?.datosAduanales?.tipoOperacion && (() => {
                  const tipoOp = selectedTrip.datosAduanales!.tipoOperacion!;
                  const docsRequeridos = DOCS_POR_TIPO_OPERACION[tipoOp] ?? [];
                  const docsRecibidos = selectedTrip.documentosRecibidos ?? [];
                  const completos = docsRequeridos.every(d => docsRecibidos.includes(d));
                  return (
                    <section>
                      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-500" /> Documentos — {tipoOp}
                        <span className={`ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full border ${completos ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-amber-50 text-amber-600 border-amber-200'}`}>
                          {docsRecibidos.filter(d => docsRequeridos.includes(d)).length}/{docsRequeridos.length}
                        </span>
                      </h3>
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                        {docsRequeridos.map(doc => {
                          const recibido = docsRecibidos.includes(doc);
                          return (
                            <button
                              key={doc}
                              onClick={async () => {
                                if (!selectedTrip) return;
                                const r = await toggleDocumentoRecibido(selectedTrip.id, doc, !recibido);
                                if (r.success) {
                                  const nuevos = recibido
                                    ? docsRecibidos.filter(d => d !== doc)
                                    : [...docsRecibidos, doc];
                                  setTrips(prev => prev.map(t => t.id === selectedTrip.id ? { ...t, documentosRecibidos: nuevos } : t));
                                  setSelectedTrip(prev => prev ? { ...prev, documentosRecibidos: nuevos } : null);
                                }
                              }}
                              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors text-xs font-medium ${recibido ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'}`}
                            >
                              {recibido
                                ? <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                : <Square className="w-3.5 h-3.5 text-slate-300 shrink-0" />}
                              <span className={recibido ? 'line-through opacity-70' : ''}>{doc}</span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })()}

                {/* ─── Fotos de POD ─── */}
                {(selectedTrip?.estatus === 'Entregado' || selectedTrip?.estatus === 'Iniciando Ruta') && (
                  <section>
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-teal-500" /> Fotos de Entrega (POD)
                    </h3>
                    <div className="space-y-3">
                      {(selectedTrip?.podFotos ?? []).length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {(selectedTrip!.podFotos ?? []).map((url, i) => (
                            <div key={i} className="flex items-center gap-1.5 bg-teal-50 border border-teal-200 rounded-lg px-2 py-1 text-xs text-teal-700">
                              <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline max-w-[120px] truncate">Foto {i + 1}</a>
                              <button onClick={async () => {
                                if (!selectedTrip) return;
                                const r = await eliminarFotoPOD(selectedTrip.id, url);
                                if (r.success) {
                                  const nuevas = (selectedTrip.podFotos ?? []).filter(f => f !== url);
                                  setTrips(prev => prev.map(t => t.id === selectedTrip.id ? { ...t, podFotos: nuevas } : t));
                                  setSelectedTrip(prev => prev ? { ...prev, podFotos: nuevas } : null);
                                }
                              }} className="text-teal-400 hover:text-red-500 transition-colors">
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={fotoPODInput}
                          onChange={e => setFotoPODInput(e.target.value)}
                          placeholder="https://drive.google.com/foto..."
                          className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400"
                        />
                        <button
                          onClick={async () => {
                            if (!selectedTrip || !fotoPODInput.trim()) return;
                            setIsSavingFoto(true);
                            const r = await agregarFotoPOD(selectedTrip.id, fotoPODInput.trim());
                            if (r.success) {
                              const nuevas = [...(selectedTrip.podFotos ?? []), fotoPODInput.trim()];
                              setTrips(prev => prev.map(t => t.id === selectedTrip.id ? { ...t, podFotos: nuevas } : t));
                              setSelectedTrip(prev => prev ? { ...prev, podFotos: nuevas } : null);
                              setFotoPODInput('');
                              showToast('Foto POD agregada.', 'success');
                            } else showToast(r.error ?? 'Error', 'error');
                            setIsSavingFoto(false);
                          }}
                          disabled={isSavingFoto || !fotoPODInput.trim()}
                          className="bg-teal-600 text-white text-xs font-bold px-3 py-2 rounded-lg hover:bg-teal-700 disabled:opacity-40 transition-colors"
                        >
                          {isSavingFoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : '+ Foto'}
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {/* ─── KM de Ruta + Dwell Time ─── */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Map className="w-4 h-4 text-purple-400" /> KM de Ruta · Dwell Time
                  </h3>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex gap-2 items-end">
                      <div className="flex-1">
                        <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">KM origen → destino</label>
                        <input
                          type="number" min={0} value={kmRutaInput || ''}
                          onChange={e => setKmRutaInput(Number(e.target.value))}
                          placeholder="p.ej. 480"
                          className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400"
                        />
                      </div>
                      <button
                        onClick={async () => {
                          if (!selectedTrip || !kmRutaInput) return;
                          setIsSavingKm(true);
                          const r = await actualizarKmRuta(selectedTrip.id, kmRutaInput);
                          if (r.success) {
                            setTrips(prev => prev.map(t => t.id === selectedTrip.id ? { ...t, kmRuta: kmRutaInput } : t));
                            showToast('KM de ruta guardado.', 'success');
                          } else showToast(r.error ?? 'Error', 'error');
                          setIsSavingKm(false);
                        }}
                        disabled={isSavingKm || !kmRutaInput}
                        className="bg-purple-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg hover:bg-purple-700 disabled:opacity-40 transition-colors mb-0.5"
                      >
                        {isSavingKm ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'OK'}
                      </button>
                    </div>
                    {selectedTrip?.costoPorKm && (
                      <p className="text-xs font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-3 py-1.5 rounded-lg">
                        Costo/km: ${selectedTrip.costoPorKm.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                      </p>
                    )}
                    {selectedTrip?.fechaArriboTerminal && (
                      <div className="text-xs text-slate-600 space-y-1 border-t border-slate-200 pt-3">
                        <p className="font-semibold text-slate-500 uppercase tracking-wider text-[10px]">Dwell Time en Terminal</p>
                        <p>Arribo: <span className="font-semibold">{new Date(selectedTrip.fechaArriboTerminal).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></p>
                        {selectedTrip.dwellTimeHoras !== null && selectedTrip.dwellTimeHoras !== undefined
                          ? <p className="font-bold text-blue-700">Total en terminal: {selectedTrip.dwellTimeHoras}h</p>
                          : <p className="text-slate-400 italic">En terminal — calculará al liberar</p>}
                      </div>
                    )}
                  </div>
                </section>

                {/* Bitácora */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Activity className="w-4 h-4" /> Bitácora del Viaje
                  </h3>

                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                    {isLoadingNotas ? (
                      <div className="animate-pulse space-y-3 mb-4">
                        {[1, 2].map(i => <div key={i} className="h-8 bg-slate-200 rounded-lg" />)}
                      </div>
                    ) : notas.length > 0 ? (
                      <div className="space-y-4 mb-4 max-h-48 overflow-y-auto pr-1">
                        {notas.map(nota => (
                          <div key={nota.id} className="flex gap-3">
                            <div className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${nota.texto.startsWith('🚨') ? 'bg-red-50 border-red-200' : 'bg-white border-slate-200'}`}>
                              <span className={`w-2 h-2 rounded-full ${nota.texto.startsWith('🚨') ? 'bg-red-400' : 'bg-purple-400'}`}></span>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 font-medium mb-0.5">
                                {nota.autor} • {nota.createdAt ? new Date(nota.createdAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }) : '—'}
                              </p>
                              <p className="text-sm text-slate-700">{nota.texto}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={notaText}
                        onChange={e => setNotaText(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleAddNota()}
                        placeholder="Agregar nota operativa..."
                        className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500"
                      />
                      <button
                        onClick={handleAddNota}
                        className="bg-slate-900 text-white p-2 rounded-lg hover:bg-slate-800 transition-colors"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </section>

              </div>

              {/* Footer */}
              <div className="p-6 border-t border-slate-200 bg-white shrink-0 space-y-3">
                {showEntregadoConfirm && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <p className="text-sm font-bold text-amber-900">Confirmar Entrega — Acción Irreversible</p>
                    </div>
                    <div className="text-xs text-amber-800 space-y-1">
                      <p><span className="font-semibold">Viaje:</span> {selectedTrip.id} · {selectedTrip.origen} → {selectedTrip.destino}</p>
                      <p><span className="font-semibold">Tarifa:</span> ${newTarifaCotizada.toLocaleString('es-MX')} MXN</p>
                      <p><span className="font-semibold">Costo:</span> ${newCostoTransporte.toLocaleString('es-MX')} MXN</p>
                      <p className={`font-bold ${newTarifaCotizada - newCostoTransporte >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                        Utilidad MORF: ${(newTarifaCotizada - newCostoTransporte).toLocaleString('es-MX')} MXN
                      </p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                      <p className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1"><MapPin className="w-3 h-3 text-teal-500"/> Prueba de Entrega (POD)</p>
                      {!podValidated ? (
                        <button type="button" onClick={() => { setPodValidated(true); showToast('Geocerca validada. Firma capturada.', 'success'); }} className="w-full bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold py-2 rounded-md transition-colors">
                          Simular Validación GPS y Firma (Obligatorio)
                        </button>
                      ) : (
                        <div className="text-[10px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-1 rounded flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-3 h-3"/> Geocerca y Firma Validadas
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => setShowEntregadoConfirm(false)}
                        className="flex-1 py-2 px-3 rounded-lg border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-colors"
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={handleSaveChanges}
                        disabled={isSaving || !podValidated}
                        className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-1.5"
                      >
                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                        Confirmar Entrega
                      </button>
                    </div>
                  </div>
                )}

                {!showEntregadoConfirm && selectedTrip && (
                  <button
                    onClick={() => { setPortalCarrierModal(selectedTrip.id); setCarrierLinkEnviado(null); setCarrierEmail(''); setCarrierNombre(''); }}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm"
                  >
                    <Truck className="w-4 h-4" /> Portal Transportista
                  </button>
                )}
                {!showEntregadoConfirm && (
                  <button
                    onClick={handleSaveChanges}
                    disabled={isSaving}
                    className="w-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl transition-colors shadow-md shadow-purple-500/20 flex items-center justify-center gap-2"
                  >
                    {isSaving ? (
                      <><Loader2 className="w-5 h-5 animate-spin" /> Guardando...</>
                    ) : newEstatus === 'Entregado' ? (
                      <><CheckCircle2 className="w-5 h-5" /> Marcar como Entregado</>
                    ) : (
                      <><CheckCircle2 className="w-5 h-5" /> Guardar Cambios</>
                    )}
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {selectedTrip && (
          <div
            className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setSelectedTrip(null)}
          />
        )}

      </main>

      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
        .custom-scrollbar:hover::-webkit-scrollbar-thumb { background: #94a3b8; }
      `}} />
    </div>
  );
}
