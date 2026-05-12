"use client";

import React, { useState } from 'react';
import { 
  LayoutDashboard, Truck, FileText, MapPin, 
  Map, UploadCloud, AlertCircle, Clock, 
  CheckCircle2, Search, Bell, X, Send, User, ChevronRight, Activity
} from 'lucide-react';

// ═══════════════════════════════════════════
// MOCK DATA
// ═══════════════════════════════════════════

type TripStatus = 'Asignación Pendiente' | 'En Tránsito' | 'Entregado';

interface MockTrip {
  id: string;
  cliente: string;
  origen: string;
  destino: string;
  config: 'Sencillo' | 'Full';
  estatus: TripStatus;
  eta: string;
  contenedor: string;
  alerta?: string;
}

const mockTrips: MockTrip[] = [
  {
    id: 'TRP-8501', cliente: 'Apex Logistics', origen: 'Manzanillo, COL', destino: 'León, GTO', config: 'Full', estatus: 'Asignación Pendiente', eta: 'Por confirmar', contenedor: 'Pendiente'
  },
  {
    id: 'TRP-8502', cliente: 'Global Forwarding', origen: 'Lázaro Cárdenas, MICH', destino: 'Querétaro, QRO', config: 'Sencillo', estatus: 'Asignación Pendiente', eta: 'Por confirmar', contenedor: 'Pendiente'
  },
  {
    id: 'TRP-8492', cliente: 'Apex Logistics', origen: 'Lázaro Cárdenas, MICH', destino: 'CDMX', config: 'Full', estatus: 'En Tránsito', eta: 'Hoy 14:30 hrs', contenedor: 'MSKU-893021', alerta: 'Lluvia intensa en ruta'
  },
  {
    id: 'TRP-8488', cliente: 'Industrias Mex', origen: 'Manzanillo, COL', destino: 'Monterrey, NL', config: 'Sencillo', estatus: 'En Tránsito', eta: 'Mañana 09:00 hrs', contenedor: 'CMAU-449201'
  },
  {
    id: 'TRP-8450', cliente: 'Global Forwarding', origen: 'Manzanillo, COL', destino: 'Guadalajara, JAL', config: 'Entregado', estatus: 'Entregado', eta: 'Ayer 18:00 hrs', contenedor: 'HLXU-119283'
  }
];

const mockBitacora = [
  { time: '10:30 AM', user: 'C4 Monitor', text: 'Unidad cruzó caseta de Tepotzotlán sin novedad.' },
  { time: '08:15 AM', user: 'Operador', text: 'Salida de terminal Contecon autorizada.' },
  { time: 'Ayer', user: 'Sistema', text: 'Viaje creado y asignado a Operador Juan P.' }
];

// ═══════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════

export default function MonitorDashboard() {
  const [activeTab, setActiveTab] = useState('Tablero');
  const [selectedTrip, setSelectedTrip] = useState<MockTrip | null>(null);

  // Columnas Kanban
  const pendientes = mockTrips.filter(t => t.estatus === 'Asignación Pendiente');
  const enTransito = mockTrips.filter(t => t.estatus === 'En Tránsito');
  const entregados = mockTrips.filter(t => t.estatus === 'Entregado');

  const TripCard = ({ trip }: { trip: MockTrip }) => (
    <div 
      onClick={() => setSelectedTrip(trip)}
      className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-purple-300 transition-all cursor-pointer group"
    >
      <div className="flex justify-between items-start mb-3">
        <span className="text-xs font-bold font-mono text-slate-700 bg-slate-100 px-2 py-1 rounded-md">{trip.id}</span>
        <span className={`text-[10px] font-bold px-2 py-1 rounded-full border ${trip.config === 'Full' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-teal-50 text-teal-700 border-teal-200'}`}>
          {trip.config === 'Full' ? '🚛 FULL' : '🚚 SENC'}
        </span>
      </div>
      <h3 className="font-bold text-slate-900 text-sm mb-1">{trip.cliente}</h3>
      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-3">
        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span className="truncate">{trip.origen} → {trip.destino}</span>
      </div>
      
      {trip.alerta && (
        <div className="mb-3 flex items-center gap-1.5 bg-amber-50 text-amber-700 text-[10px] font-bold px-2 py-1 rounded-md border border-amber-200">
          <AlertCircle className="w-3 h-3" /> {trip.alerta}
        </div>
      )}

      <div className="pt-3 border-t border-slate-100 flex justify-between items-center mt-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Clock className="w-3.5 h-3.5 text-purple-500" />
          {trip.eta}
        </div>
        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-purple-600 transition-colors" />
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-slate-50 font-sans overflow-hidden">
      
      {/* SIDEBAR OSCURO */}
      <aside className="w-20 md:w-64 bg-slate-900 text-slate-300 flex flex-col transition-all duration-300 shrink-0 border-r border-slate-800 shadow-2xl z-20">
        <div className="h-20 flex items-center justify-center md:justify-start md:px-8 border-b border-slate-800">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg">M</div>
          <span className="ml-3 font-montserrat font-bold text-white text-xl hidden md:block tracking-tight">MORF <span className="text-purple-400 font-medium">C4</span></span>
        </div>
        
        <nav className="flex-1 py-8 px-4 space-y-2">
          {[
            { id: 'Tablero', icon: LayoutDashboard, label: 'Tablero Activo' },
            { id: 'Unidades', icon: Truck, label: 'Flota & Unidades' },
            { id: 'Documentos', icon: FileText, label: 'Documentación' },
            { id: 'Alertas', icon: Activity, label: 'Alertas Sentinel' },
          ].map(item => (
            <button 
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-3 rounded-xl transition-all ${
                activeTab === item.id ? 'bg-purple-600/20 text-purple-400 font-semibold' : 'hover:bg-slate-800 hover:text-white'
              }`}
            >
              <item.icon className="w-5 h-5" />
              <span className="hidden md:block text-sm">{item.label}</span>
            </button>
          ))}
        </nav>
        
        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center justify-center md:justify-start gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
              <User className="w-5 h-5 text-slate-400" />
            </div>
            <div className="hidden md:block overflow-hidden">
              <p className="text-sm font-bold text-white truncate">Monitor C4</p>
              <p className="text-xs text-slate-500 truncate">Turno Matutino</p>
            </div>
          </div>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        
        {/* Top Header Barra de Búsqueda */}
        <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 z-10">
          <div className="relative w-full max-w-md hidden sm:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input 
              type="text" 
              placeholder="Buscar contenedor, viaje o cliente..." 
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
            />
          </div>
          <h2 className="sm:hidden font-bold text-slate-800">Tablero C4</h2>
          <div className="flex items-center gap-4">
            <button className="relative p-2 text-slate-400 hover:text-purple-600 transition-colors">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
            </button>
          </div>
        </header>

        {/* Tablero Kanban */}
        <div className="flex-1 overflow-x-auto overflow-y-hidden p-6">
          <div className="flex gap-6 h-full min-w-[800px]">
            
            {/* Columna 1: Pendientes */}
            <div className="flex-1 flex flex-col bg-slate-100/50 rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-4 px-2">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span> Asignación Pendiente
                </h3>
                <span className="bg-slate-200 text-slate-600 text-xs font-bold px-2 py-0.5 rounded-full">{pendientes.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
                {pendientes.map(t => <TripCard key={t.id} trip={t} />)}
              </div>
            </div>

            {/* Columna 2: En Tránsito */}
            <div className="flex-1 flex flex-col bg-purple-50/30 rounded-2xl border border-purple-100 p-4">
              <div className="flex items-center justify-between mb-4 px-2">
                <h3 className="font-bold text-purple-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500 animate-pulse"></span> En Tránsito
                </h3>
                <span className="bg-purple-200 text-purple-800 text-xs font-bold px-2 py-0.5 rounded-full">{enTransito.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
                {enTransito.map(t => <TripCard key={t.id} trip={t} />)}
              </div>
            </div>

            {/* Columna 3: Entregados */}
            <div className="flex-1 flex flex-col bg-teal-50/30 rounded-2xl border border-teal-100 p-4">
              <div className="flex items-center justify-between mb-4 px-2">
                <h3 className="font-bold text-teal-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-500"></span> Entregados
                </h3>
                <span className="bg-teal-200 text-teal-800 text-xs font-bold px-2 py-0.5 rounded-full">{entregados.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
                {entregados.map(t => <TripCard key={t.id} trip={t} />)}
              </div>
            </div>

          </div>
        </div>

        {/* MODAL OPERATIVO (Slide-over) */}
        <div className={`fixed inset-y-0 right-0 w-full max-w-md bg-white shadow-2xl border-l border-slate-200 transform transition-transform duration-300 ease-in-out z-50 flex flex-col ${selectedTrip ? 'translate-x-0' : 'translate-x-full'}`}>
          {selectedTrip && (
            <>
              {/* Modal Header */}
              <div className="h-20 px-6 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
                <div>
                  <h2 className="font-bold text-lg text-slate-900">{selectedTrip.id}</h2>
                  <p className="text-xs text-slate-500 font-medium">{selectedTrip.cliente}</p>
                </div>
                <button 
                  onClick={() => setSelectedTrip(null)}
                  className="p-2 bg-white border border-slate-200 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body Scrollable */}
              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                
                {/* 1. Detalles y Estatus */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <LayoutDashboard className="w-4 h-4" /> Estatus Operativo
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Estatus Actual</label>
                      <select className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all">
                        <option>Asignación Pendiente</option>
                        <option>Cargando en Terminal</option>
                        <option>En Tránsito</option>
                        <option>Entregado</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">ETA (Llegada Estimada)</label>
                      <div className="relative">
                        <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input type="text" defaultValue={selectedTrip.eta} className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all" />
                      </div>
                    </div>
                  </div>
                </section>

                {/* 2. Documentos Operativos */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Documentación
                  </h3>
                  
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-slate-700 mb-2">Carta Porte (PDF)</label>
                    <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:bg-slate-50 transition-colors cursor-pointer group">
                      <div className="w-10 h-10 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                        <UploadCloud className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-semibold text-slate-700 mb-1">Arrastra el documento aquí</p>
                      <p className="text-xs text-slate-500">PDF, máximo 5MB</p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Link Cuenta Espejo (GPS)</label>
                    <div className="relative">
                      <Map className="w-4 h-4 text-teal-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input type="url" placeholder="https://gps..." className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all" />
                    </div>
                  </div>
                </section>

                {/* 3. Bitácora / Timeline */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Activity className="w-4 h-4" /> Bitácora del Viaje
                  </h3>
                  
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                    <div className="space-y-4 mb-4">
                      {mockBitacora.map((nota, i) => (
                        <div key={i} className="flex gap-3">
                          <div className="w-6 h-6 rounded-full bg-white border border-slate-200 flex flex-col items-center justify-center shrink-0 mt-0.5">
                            <span className="w-2 h-2 rounded-full bg-slate-300"></span>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 font-medium mb-0.5">{nota.user} • {nota.time}</p>
                            <p className="text-sm text-slate-700">{nota.text}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    {/* Input nueva nota */}
                    <div className="flex gap-2">
                      <input type="text" placeholder="Agregar nota operativa..." className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500" />
                      <button className="bg-slate-900 text-white p-2 rounded-lg hover:bg-slate-800 transition-colors">
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </section>

              </div>

              {/* Modal Footer */}
              <div className="p-6 border-t border-slate-200 bg-white shrink-0">
                <button className="w-full bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 px-4 rounded-xl transition-colors shadow-md shadow-purple-500/20 flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-5 h-5" /> Guardar Cambios
                </button>
              </div>
            </>
          )}
        </div>
        
        {/* Backdrop for mobile (optional) */}
        {selectedTrip && (
          <div 
            className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setSelectedTrip(null)}
          ></div>
        )}

      </main>

      {/* Estilos para ocultar scrollbars nativas pero mantener scroll */}
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 4px;
        }
        .custom-scrollbar:hover::-webkit-scrollbar-thumb {
          background: #94a3b8;
        }
      `}} />
    </div>
  );
}
