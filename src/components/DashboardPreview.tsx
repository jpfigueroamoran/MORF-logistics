import React from 'react';
import { Package, MapPin, Calendar, FileText, ShieldAlert, AlertTriangle, ExternalLink, Map, MessageCircle } from 'lucide-react';

export default function DashboardPreview() {
  return (
    <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 -mt-10 z-20">
      
      {/* Decorative Glow */}
      <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 to-teal-500/20 blur-[100px] -z-10 rounded-full"></div>

      <div className="bg-slate-800/5 p-2 md:p-3 rounded-[2rem] border border-slate-200/50 backdrop-blur-xl shadow-2xl">
        <div className="bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-lg">
          
          {/* Header Mockup (Browser Window) */}
          <div className="bg-slate-100 border-b border-slate-200 px-4 py-3 flex items-center gap-4">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-red-400"></div>
              <div className="w-3 h-3 rounded-full bg-amber-400"></div>
              <div className="w-3 h-3 rounded-full bg-emerald-400"></div>
            </div>
            <div className="bg-white px-4 py-1.5 rounded-md text-xs font-medium text-slate-400 border border-slate-200/60 w-full max-w-sm mx-auto text-center shadow-sm flex items-center justify-center gap-2">
              <div className="w-3 h-3 bg-slate-200 rounded-sm"></div>
              torre.morflogistics.com
            </div>
          </div>

          {/* Dashboard Body Mockup */}
          <div className="p-6 md:p-10 bg-slate-50/50">
            <div className="flex justify-between items-end mb-6">
              <div>
                <h3 className="font-montserrat font-bold text-xl md:text-2xl text-slate-900">Mis Viajes Activos</h3>
                <p className="text-sm text-slate-500">Monitorea y gestiona tus contenedores en tiempo real.</p>
              </div>
            </div>

            {/* Trip Card Mockup */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-md overflow-hidden transform hover:-translate-y-1 transition-all duration-300">
              {/* Card Header */}
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-3">
                  <span className="bg-white px-3 py-1 rounded-lg border border-slate-200 font-mono text-xs font-bold text-slate-700 shadow-sm">MORF-892A</span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-100 text-teal-800 border border-teal-200 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse"></span>
                    En Tránsito
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                  <Package className="w-4 h-4 text-slate-400" /> MSKU 1234567 (40 HQ)
                </div>
              </div>

              {/* Card Body */}
              <div className="p-6">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6 mb-6">
                  <div className="flex flex-col relative">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1"><MapPin className="w-3 h-3"/> Origen</span>
                    <strong className="text-sm md:text-base text-slate-900">Lázaro Cárdenas - APM</strong>
                  </div>
                  <div className="flex flex-col relative">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1"><MapPin className="w-3 h-3 text-[#14B8A6]"/> Destino Final</span>
                    <strong className="text-sm md:text-base text-slate-900">Parque Industrial Qro.</strong>
                  </div>
                  <div className="flex flex-col hidden md:flex">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1"><Calendar className="w-3 h-3"/> ETA / Llegada</span>
                    <strong className="text-sm md:text-base text-slate-800">18 de Mayo, 14:00 hrs</strong>
                  </div>
                </div>

                {/* Sentinel Alert Mockup */}
                <div className="bg-red-50 border border-red-100 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative overflow-hidden mt-6">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/5 rounded-full blur-2xl"></div>
                  <div className="flex items-center gap-3 relative z-10">
                    <div className="bg-red-100 p-2.5 rounded-full">
                      <ShieldAlert className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-red-900 flex items-center gap-2">
                        MORF Sentinel <span className="px-2 py-0.5 bg-red-200 text-red-800 rounded-full text-[9px] uppercase tracking-wider">Alerta Michoacán</span>
                      </p>
                      <p className="text-xs text-red-700 mt-0.5 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3"/> Posible bloqueo detectado. C4 coordinando ruta alterna.
                      </p>
                    </div>
                  </div>
                  <button className="bg-[#25D366] text-white px-4 py-2 rounded-lg text-xs font-bold shadow-sm hover:bg-[#20bd5a] transition-colors shrink-0 relative z-10 flex items-center gap-2">
                    <MessageCircle className="w-4 h-4"/> Agente WhatsApp
                  </button>
                </div>
              </div>

              {/* Card Footer (Actions) */}
              <div className="bg-slate-50 border-t border-slate-100 px-6 py-4 flex flex-wrap gap-3">
                <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold shadow-sm">
                  <FileText className="w-4 h-4 text-slate-500" /> Carta Porte
                </button>
                <button className="flex items-center gap-2 px-4 py-2 bg-[#14B8A6]/10 border border-[#14B8A6]/20 text-[#0F766E] rounded-lg text-xs font-bold shadow-sm">
                  <Map className="w-4 h-4" /> GPS Espejo <ExternalLink className="w-3 h-3" />
                </button>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
