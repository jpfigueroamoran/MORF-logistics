"use client";

import React, { useState } from 'react';
import { 
  PackageCheck, Clock, TrendingDown, Timer,
  MapPin, Navigation, FileText, Download, CheckCircle2,
  AlertCircle, ChevronRight, BarChart3, Truck, Building
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar
} from 'recharts';

// ═══════════════════════════════════════════
// MOCK DATA
// ═══════════════════════════════════════════

const monthlyVolume = [
  { name: 'Ene', contenedores: 15 },
  { name: 'Feb', contenedores: 22 },
  { name: 'Mar', contenedores: 28 },
  { name: 'Abr', contenedores: 35 },
  { name: 'May', contenedores: 42 },
  { name: 'Jun', contenedores: 50 },
];

const activeTrips = [
  {
    id: 'TRP-8492',
    origen: 'Lázaro Cárdenas, MICH',
    destino: 'Querétaro, QRO',
    contenedor: 'MSKU-893021-4',
    estatus: 'En Tránsito (Autopista Siglo XXI)',
    progreso: 65,
    eta: '14:30 HRS',
    tipo: 'Sencillo',
    alerta: null
  },
  {
    id: 'TRP-8493',
    origen: 'Manzanillo, COL',
    destino: 'Ciudad de México, CDMX',
    contenedor: 'CMAU-449201-8 / HLXU-119283-0',
    estatus: 'Cargando en Terminal (Contecon)',
    progreso: 15,
    eta: 'Mañana 08:00 HRS',
    tipo: 'Full',
    alerta: 'Retraso menor en aduana'
  }
];

const historyTrips = [
  { id: 'TRP-8450', fecha: '10 May 2026', ruta: 'Manzanillo → León', config: 'Full', status: 'Entregado a tiempo' },
  { id: 'TRP-8432', fecha: '05 May 2026', ruta: 'Lázaro Cárdenas → CDMX', config: 'Sencillo', status: 'Entregado a tiempo' },
  { id: 'TRP-8411', fecha: '28 Abr 2026', ruta: 'Manzanillo → Monterrey', config: 'Full', status: 'Entregado con retraso' },
  { id: 'TRP-8395', fecha: '22 Abr 2026', ruta: 'Lázaro Cárdenas → Querétaro', config: 'Sencillo', status: 'Entregado a tiempo' },
];

// ═══════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-20">
      
      {/* HEADER DE LA TORRE DE CONTROL */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="text-purple-600 w-7 h-7" />
                Torre de Control <span className="font-light text-slate-400 hidden sm:inline">| Sentinel Intelligence</span>
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-slate-900">Grupo Logístico Apex</p>
                <p className="text-xs text-slate-500">ID Cliente: CLI-9938</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center border border-purple-200">
                <Building className="w-5 h-5 text-purple-600" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        
        {/* SECCIÓN 1: TOP WIDGETS (KPIs) */}
        <section>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Widget 1 */}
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

            {/* Widget 2 */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-teal-50 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
              <div className="flex justify-between items-start relative z-10">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">OTIF (On-Time Delivery)</p>
                  <h3 className="text-3xl font-bold text-teal-500">97.5%</h3>
                </div>
                <div className="p-3 bg-teal-50 rounded-xl text-teal-600">
                  <Clock className="w-6 h-6" />
                </div>
              </div>
              <div className="mt-4 flex items-center text-sm text-slate-500">
                Nivel de Servicio Nivel A
              </div>
            </div>

            {/* Widget 3 */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Ahorro Est. Demoras</p>
                  <h3 className="text-3xl font-bold text-slate-900">$12,400 <span className="text-sm font-normal text-slate-400">USD</span></h3>
                </div>
                <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                  <TrendingDown className="w-6 h-6" />
                </div>
              </div>
              <div className="mt-4 flex items-center text-sm text-slate-500">
                Por retiro ágil en puertos
              </div>
            </div>

            {/* Widget 4 */}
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
              <div className="mt-4 flex items-center text-sm text-slate-500">
                Lázaro Cárdenas → Bajío
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 2: LIVE TRACKING & CHARTS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Tracking Activo */}
          <section className="lg:col-span-2 space-y-6">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Navigation className="w-5 h-5 text-purple-600" /> Operación en Tránsito
            </h2>
            
            <div className="space-y-4">
              {activeTrips.map((trip) => (
                <div key={trip.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all group">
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

                    {/* Progress Bar & Route */}
                    <div className="relative mb-6">
                      <div className="flex justify-between text-sm font-medium text-slate-600 mb-2">
                        <span className="flex items-center gap-1"><MapPin className="w-4 h-4 text-slate-400" /> {trip.origen}</span>
                        <span className="flex items-center gap-1"><MapPin className="w-4 h-4 text-purple-600" /> {trip.destino}</span>
                      </div>
                      <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-purple-500 to-teal-400 rounded-full relative"
                          style={{ width: `${trip.progreso}%` }}
                        >
                          <div className="absolute right-0 top-0 bottom-0 w-4 bg-white/30 animate-pulse"></div>
                        </div>
                      </div>
                      <div className="flex justify-between items-center mt-2">
                        <p className="text-xs font-semibold text-purple-600">{trip.progreso}% Completado</p>
                        <p className="text-xs text-slate-500">{trip.estatus}</p>
                      </div>
                    </div>

                    {/* Alertas & Acciones */}
                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-4 border-t border-slate-100">
                      {trip.alerta ? (
                        <div className="flex items-center gap-2 text-amber-600 text-sm font-medium bg-amber-50 px-3 py-1.5 rounded-lg w-full sm:w-auto">
                          <AlertCircle className="w-4 h-4" /> {trip.alerta}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium bg-emerald-50 px-3 py-1.5 rounded-lg w-full sm:w-auto">
                          <CheckCircle2 className="w-4 h-4" /> Ruta sin contratiempos
                        </div>
                      )}
                      
                      <button className="w-full sm:w-auto bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2 px-6 rounded-lg transition-colors flex items-center justify-center gap-2">
                        Ver GPS (Espejo) <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Gráfica de Volumen */}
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
                        <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#7C3AED" stopOpacity={0}/>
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

        {/* SECCIÓN 3: HISTORIAL Y DOCUMENTACIÓN */}
        <section className="pt-4">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-slate-600" /> Historial y Documentación
            </h2>
            <button className="text-purple-600 text-sm font-semibold hover:text-purple-700">Ver todo</button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Viaje / Fecha</th>
                    <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Ruta</th>
                    <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Estatus</th>
                    <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Documentos Oficiales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historyTrips.map((trip) => (
                    <tr key={trip.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="py-4 px-6">
                        <p className="font-semibold text-slate-900">{trip.id}</p>
                        <p className="text-sm text-slate-500">{trip.fecha}</p>
                      </td>
                      <td className="py-4 px-6">
                        <p className="text-sm text-slate-700 font-medium">{trip.ruta}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{trip.config}</p>
                      </td>
                      <td className="py-4 px-6">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium ${
                          trip.status.includes('tiempo') ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          <div className={`w-1.5 h-1.5 rounded-full ${trip.status.includes('tiempo') ? 'bg-emerald-500' : 'bg-amber-500'}`}></div>
                          {trip.status}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex justify-end gap-2 opacity-80 group-hover:opacity-100 transition-opacity">
                          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-purple-300 hover:bg-purple-50 text-slate-600 hover:text-purple-700 rounded-lg text-xs font-semibold transition-all shadow-sm">
                            <FileText className="w-3.5 h-3.5" /> Carta Porte
                          </button>
                          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-teal-300 hover:bg-teal-50 text-slate-600 hover:text-teal-700 rounded-lg text-xs font-semibold transition-all shadow-sm">
                            <Download className="w-3.5 h-3.5" /> POD
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className="py-4 px-6 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-sm text-slate-500">
              <span>Mostrando 4 de 42 viajes</span>
              <div className="flex gap-1">
                <button className="px-3 py-1 border border-slate-200 bg-white rounded hover:bg-slate-50 disabled:opacity-50" disabled>Anterior</button>
                <button className="px-3 py-1 border border-slate-200 bg-white rounded hover:bg-slate-50">Siguiente</button>
              </div>
            </div>
          </div>
        </section>

      </main>
    </div>
  );
}
