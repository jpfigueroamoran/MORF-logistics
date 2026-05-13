"use client";

import React, { useState, useEffect } from 'react';
import { provisionNewClient, LeadOnboardingData } from '@/app/actions/onboarding';
import { sendExpedienteToCarrier, getAllViajesOperaciones, getUsuarios, type Viaje, type Usuario } from '@/app/actions/operations';
import {
  CheckCircle2, UserPlus, Users, Search, Copy, Loader2,
  ArrowRight, LayoutDashboard, Truck, Briefcase, Send, MapPin
} from 'lucide-react';
import Link from 'next/link';

// ═══════════════════════════════════════════
// MOCK DATA
// ═══════════════════════════════════════════

const MOCK_LEADS: LeadOnboardingData[] = [
  {
    nombre: 'Juan Pérez',
    empresa: 'Apex Logistics SA de CV',
    email: 'qfbjupamo@gmail.com',
    telefono: '+525551234567',
    origen: 'Lázaro Cárdenas - APM Terminals',
    destino: 'Parque Industrial Qro.',
    configuracion: 'Full',
    pesoTon: 45,
    tipoContenedor: 'MSKU 1234567 (40 HQ)',
  },
  {
    nombre: 'Ana Rodríguez',
    empresa: 'Global Forwarding MX',
    email: 'ana.rodriguez@globalf.com',
    telefono: '+528189876543',
    origen: 'Manzanillo - Contecon',
    destino: 'Monterrey, NL',
    configuracion: 'Sencillo',
    pesoTon: 22,
    tipoContenedor: 'Pendiente de asignación',
  },
];

const MOCK_CLIENTES = [
  { id: 'usr_8492019482', empresa: 'Industrias Mex', email: 'logistica@indmex.com' },
];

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

const MOCK_VIAJES_ACTIVOS: ViajeActivo[] = [
  {
    id: 'TRP-8492',
    cliente: 'Apex Logistics',
    origen: 'Lázaro Cárdenas, MICH',
    destino: 'Querétaro, QRO',
    contenedor: 'MSKU-893021-4',
    tipo: 'Sencillo',
    estatus: 'En Tránsito',
    tieneDatosCartaPorte: true,
    expedienteEstatus: 'Pendiente',
  },
  {
    id: 'TRP-8493',
    cliente: 'Global Forwarding MX',
    origen: 'Manzanillo, COL',
    destino: 'Ciudad de México, CDMX',
    contenedor: 'CMAU-449201-8 / HLXU-119283-0',
    tipo: 'Full',
    estatus: 'Cargando en Terminal',
    tieneDatosCartaPorte: true,
    expedienteEstatus: 'Pendiente',
  },
  {
    id: 'TRP-8504',
    cliente: 'Industrias Mex',
    origen: 'Altamira, TAMPS',
    destino: 'Monterrey, NL',
    contenedor: 'Pendiente de asignación',
    tipo: 'Sencillo',
    estatus: 'En asignación de unidad',
    tieneDatosCartaPorte: false,
    expedienteEstatus: 'Pendiente',
  },
];

// ═══════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<'pipeline' | 'viajes' | 'clientes'>('pipeline');

  const [leads, setLeads] = useState<LeadOnboardingData[]>(MOCK_LEADS);
  const [processingEmail, setProcessingEmail] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [viajes, setViajes] = useState<ViajeActivo[]>([]);
  const [isLoadingViajes, setIsLoadingViajes] = useState(false);
  const [clientes, setClientes] = useState<Usuario[]>([]);
  const [isLoadingClientes, setIsLoadingClientes] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (activeTab === 'viajes' && viajes.length === 0) {
      setIsLoadingViajes(true);
      getAllViajesOperaciones().then(result => {
        if (result.success && result.data) {
          setViajes(result.data.map(v => ({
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
      getUsuarios().then(result => {
        if (result.success && result.data) setClientes(result.data);
        setIsLoadingClientes(false);
      });
    }
  }, [activeTab]);

  const showNotification = (message: string, type: 'success' | 'error') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 5000);
  };

  const handleConvertirLead = async (lead: LeadOnboardingData) => {
    setProcessingEmail(lead.email);
    try {
      const result = await provisionNewClient(lead);
      if (result.success) {
        showNotification('Cliente provisionado. Accesos enviados y viaje creado en consola operativa.', 'success');
        setLeads(prev => prev.filter(l => l.email !== lead.email));
      } else {
        showNotification(result.error || 'Error al provisionar cliente.', 'error');
      }
    } catch {
      showNotification('Error crítico de red o servidor.', 'error');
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
        showNotification(`Expediente de ${viajeId} enviado al transportista.`, 'success');
      } else {
        setViajes(prev => prev.map(v => v.id === viajeId ? { ...v, expedienteEstatus: 'Error' } : v));
        showNotification(result.error || 'Error al enviar expediente.', 'error');
      }
    } catch {
      setViajes(prev => prev.map(v => v.id === viajeId ? { ...v, expedienteEstatus: 'Error' } : v));
      showNotification('Error crítico de red o servidor.', 'error');
    }
  };

  const filteredClientes = clientes.filter(c =>
    c.empresa.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-12 font-inter pb-24 relative">

      {/* TOAST */}
      {notification && (
        <div className={`fixed top-6 right-6 z-50 animate-in slide-in-from-right-8 fade-in duration-300 max-w-sm w-full shadow-2xl rounded-2xl border flex items-start gap-3 p-4 ${
          notification.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" />
          <div>
            <h4 className="font-bold text-sm">{notification.type === 'success' ? 'Éxito' : 'Error'}</h4>
            <p className="text-sm opacity-90 mt-0.5">{notification.message}</p>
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
          <Link href="/monitor" className="bg-slate-900 text-white px-5 py-2.5 rounded-full font-semibold hover:bg-black transition-colors shadow-sm text-sm shrink-0 flex items-center gap-2">
            <LayoutDashboard className="w-4 h-4" /> Consola C4
          </Link>
        </div>

        {/* TABS */}
        <div className="flex gap-2 mb-8 bg-slate-200/50 p-1 rounded-2xl w-full max-w-lg">
          {(
            [
              { key: 'pipeline', icon: Briefcase, label: 'Bandeja B2B' },
              { key: 'viajes',   icon: Truck,    label: 'Viajes Activos' },
              { key: 'clientes', icon: Users,     label: 'Directorio' },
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
                            onClick={() => handleConvertirLead(lead)}
                            disabled={processingEmail === lead.email}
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
                <span className="bg-teal-100 text-teal-700 font-bold px-3 py-1 rounded-full text-sm">
                  {viajes.length} Activos
                </span>
              </div>

              {isLoadingViajes ? (
                <div className="animate-pulse space-y-4">
                  {[1, 2, 3].map(i => <div key={i} className="h-24 bg-slate-50 rounded-2xl border border-slate-200" />)}
                </div>
              ) : viajes.length === 0 ? (
                <div className="text-center py-12 text-slate-400">No hay viajes activos en Firestore.</div>
              ) : null}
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
                        {/* Info viaje */}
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

                        {/* Estatus + acción */}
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
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Buscar empresa..."
                    className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                  />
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
                      <th className="pb-3 font-semibold text-right">UID (Sistema)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClientes.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-slate-400">No hay clientes registrados o no coinciden con la búsqueda.</td>
                      </tr>
                    ) : (
                      filteredClientes.map(c => (
                        <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors">
                          <td className="py-4 font-bold text-slate-800">{c.empresa}</td>
                          <td className="py-4 text-slate-600 text-sm">{c.email}</td>
                          <td className="py-4 text-right">
                            <span className="inline-flex items-center gap-2 bg-slate-100 border border-slate-200 text-slate-600 px-3 py-1 rounded-md text-xs font-mono">
                              {c.id.substring(0, 8)}...
                              <button onClick={() => navigator.clipboard.writeText(c.id)} className="hover:text-[#7C3AED] transition-colors" title="Copiar UID">
                                <Copy className="w-3 h-3" />
                              </button>
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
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
