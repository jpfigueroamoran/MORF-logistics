"use client";

import { useState } from 'react';
import { Satellite, BarChart3, X, Map, TrendingUp, Clock, PackageCheck } from 'lucide-react';

interface TrackingViewProps {
  trackingUrl?: string | null;
  viajeId?: string;
  origen?: string;
  destino?: string;
  progreso?: number;
  eta?: string;
  onClose?: () => void;
}

export default function TrackingView({
  trackingUrl,
  viajeId = '',
  origen = '',
  destino = '',
  progreso = 0,
  eta = '',
  onClose,
}: TrackingViewProps) {
  const [showMap, setShowMap] = useState(true);

  return (
    <div className="flex flex-col h-full bg-slate-900 relative">

      {/* TOP BAR */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <span className="w-3 h-3 rounded-full bg-red-500" />
            <span className="w-3 h-3 rounded-full bg-yellow-400" />
            <span className="w-3 h-3 rounded-full bg-green-400 animate-pulse" />
          </div>
          <span className="text-slate-300 text-sm font-semibold">{viajeId}</span>
          {origen && destino && (
            <span className="text-slate-500 text-xs hidden sm:inline">{origen} → {destino}</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* TOGGLE */}
          <div className="flex bg-slate-700 rounded-lg p-1 gap-1">
            <button
              onClick={() => setShowMap(true)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                showMap ? 'bg-teal-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Map className="w-3.5 h-3.5" /> Mapa
            </button>
            <button
              onClick={() => setShowMap(false)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                !showMap ? 'bg-purple-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> KPIs
            </button>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* CONTENIDO */}
      <div className="flex-1 overflow-hidden">

        {/* VISTA: MAPA */}
        {showMap && (
          <>
            {trackingUrl ? (
              <iframe
                src={trackingUrl}
                className="w-full h-full border-0"
                allow="geolocation"
                title={`GPS ${viajeId}`}
                sandbox="allow-scripts allow-same-origin"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-5 px-6 text-center">
                <div className="w-20 h-20 rounded-full bg-slate-800 border border-slate-600 flex items-center justify-center">
                  <Satellite className="w-10 h-10 text-slate-500" />
                </div>
                <div>
                  <p className="text-slate-200 font-semibold text-lg mb-2">Preparando unidad para salida</p>
                  <p className="text-slate-500 text-sm max-w-sm">
                    La telemetría GPS estará disponible en breve una vez que el monitorista asigne la unidad e inicie la ruta.
                  </p>
                </div>
                <div className="flex gap-2 mt-2">
                  {[0, 200, 400].map(d => (
                    <span
                      key={d}
                      className="w-2.5 h-2.5 rounded-full bg-teal-500/50 animate-pulse"
                      style={{ animationDelay: `${d}ms` }}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* VISTA: KPIs */}
        {!showMap && (
          <div className="p-6 space-y-4 overflow-y-auto h-full">
            <h3 className="text-white font-bold text-lg mb-4">Métricas del Viaje</h3>

            {/* Barra de progreso */}
            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
              <div className="flex justify-between text-xs font-semibold text-slate-400 mb-2">
                <span>{origen || 'Origen'}</span>
                <span>{destino || 'Destino'}</span>
              </div>
              <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 to-teal-400 rounded-full transition-all duration-1000 relative"
                  style={{ width: `${progreso}%` }}
                >
                  <div className="absolute right-0 top-0 bottom-0 w-4 bg-white/20 animate-pulse" />
                </div>
              </div>
              <p className="text-right text-teal-400 font-bold text-sm mt-2">{progreso}% completado</p>
            </div>

            {/* KPI cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-4 h-4 text-purple-400" />
                  <span className="text-slate-400 text-xs font-semibold uppercase">ETA</span>
                </div>
                <p className="text-white font-bold text-lg">{eta || '—'}</p>
              </div>

              <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="w-4 h-4 text-teal-400" />
                  <span className="text-slate-400 text-xs font-semibold uppercase">Velocidad</span>
                </div>
                <p className="text-white font-bold text-lg">82 <span className="text-slate-400 text-sm font-normal">km/h</span></p>
              </div>

              <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                <div className="flex items-center gap-2 mb-2">
                  <PackageCheck className="w-4 h-4 text-emerald-400" />
                  <span className="text-slate-400 text-xs font-semibold uppercase">Estado</span>
                </div>
                <p className="text-emerald-400 font-bold text-sm">Sin incidencias</p>
              </div>

              <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                <div className="flex items-center gap-2 mb-2">
                  <Map className="w-4 h-4 text-amber-400" />
                  <span className="text-slate-400 text-xs font-semibold uppercase">GPS</span>
                </div>
                <p className={`font-bold text-sm ${trackingUrl ? 'text-teal-400' : 'text-slate-500'}`}>
                  {trackingUrl ? 'Activo' : 'Pendiente'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
