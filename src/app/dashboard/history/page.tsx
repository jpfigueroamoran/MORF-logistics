"use client";

import React, { useState, useEffect } from 'react';
import { FileText, Download, Clock, Loader2 } from 'lucide-react';
import { getMyViajes, type Viaje } from '@/app/actions/operations';

function formatFecha(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function HistoryPage() {
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyViajes().then(res => {
      if (res.success && res.data) {
        setViajes(res.data.filter(t => t.estatus === 'Entregado'));
      }
      setLoading(false);
    });
  }, []);

  return (
    <div className="p-4 sm:p-8">
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Clock className="w-6 h-6 text-purple-600" />
          Historial de Viajes
        </h2>
        <span className="text-sm text-slate-500">
          {!loading && `${viajes.length} viaje${viajes.length !== 1 ? 's' : ''} entregado${viajes.length !== 1 ? 's' : ''}`}
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 gap-3 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            Cargando historial...
          </div>
        ) : viajes.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-sm">
            Aún no hay viajes entregados. Aparecerán aquí una vez completados.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Viaje / Fecha</th>
                    <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Ruta</th>
                    <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Tipo</th>
                    <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Documentos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viajes.map((trip) => (
                    <tr key={trip.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="py-4 px-6">
                        <p className="font-semibold text-slate-900">{trip.id}</p>
                        <p className="text-sm text-slate-500">{formatFecha(trip.fechaSalidaReal ?? trip.createdAt)}</p>
                      </td>
                      <td className="py-4 px-6">
                        <p className="text-sm font-medium text-slate-700">{trip.origen} → {trip.destino}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{trip.contenedor}</p>
                      </td>
                      <td className="py-4 px-6">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold ${
                          trip.tipo === 'Full' ? 'bg-purple-50 text-purple-700' : 'bg-teal-50 text-teal-700'
                        }`}>
                          {trip.tipo === 'Full' ? '🚛 Full' : '🚚 Sencillo'}
                        </span>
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
                  ))}
                </tbody>
              </table>
            </div>
            <div className="py-4 px-6 border-t border-slate-100 bg-slate-50 text-sm text-slate-500">
              {viajes.length} viaje{viajes.length !== 1 ? 's' : ''} completado{viajes.length !== 1 ? 's' : ''}
            </div>
          </>
        )}
      </div>
    </div>
    </div>
  );
}
