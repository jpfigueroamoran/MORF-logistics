"use client";

import { Satellite } from 'lucide-react';

interface MapaSeguimientoProps {
  urlGps?: string | null;
  titulo?: string;
}

export default function MapaSeguimiento({ urlGps, titulo = 'Vista GPS en Vivo' }: MapaSeguimientoProps) {
  if (!urlGps) {
    return (
      <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center gap-4 bg-slate-900 rounded-2xl border border-slate-700 text-center px-6 py-12">
        <div className="w-16 h-16 rounded-full bg-slate-800 border border-slate-600 flex items-center justify-center">
          <Satellite className="w-8 h-8 text-slate-500" />
        </div>
        <div>
          <p className="font-semibold text-slate-300 text-base">Esperando señal de telemetría</p>
          <p className="text-slate-500 text-sm mt-1">La unidad GPS estará disponible una vez que se asigne el transportista.</p>
        </div>
        <div className="flex gap-1.5 mt-2">
          <span className="w-2 h-2 rounded-full bg-slate-600 animate-pulse" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 rounded-full bg-slate-600 animate-pulse" style={{ animationDelay: '200ms' }} />
          <span className="w-2 h-2 rounded-full bg-slate-600 animate-pulse" style={{ animationDelay: '400ms' }} />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 shadow-lg flex flex-col">
      <div className="bg-slate-900 px-4 py-2.5 flex items-center gap-2 shrink-0">
        <div className="flex gap-1.5">
          <span className="w-3 h-3 rounded-full bg-red-500" />
          <span className="w-3 h-3 rounded-full bg-yellow-500" />
          <span className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
        </div>
        <span className="text-slate-400 text-xs font-mono flex-1 text-center truncate">{titulo}</span>
      </div>
      <iframe
        src={urlGps}
        className="w-full flex-1"
        style={{ minHeight: '260px' }}
        allow="geolocation"
        title={titulo}
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  );
}
