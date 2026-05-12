"use client";

import React, { useState } from 'react';
import { updateViajeStatus, attachDocumentos, Viaje, UserRole } from '@/app/actions/operations';
import { FileText, Map, Loader2, CheckCircle, Save } from 'lucide-react';

interface ViajeOperativoCardProps {
  viaje: Viaje;
  currentUserRole: UserRole;
}

export default function ViajeOperativoCard({ viaje, currentUserRole }: ViajeOperativoCardProps) {
  const [estatus, setEstatus] = useState(viaje.estatus);
  const [eta, setEta] = useState(viaje.eta);
  const [cartaPorteUrl, setCartaPorteUrl] = useState(viaje.cartaPorteUrl || '');
  const [cuentaEspejoUrl, setCuentaEspejoUrl] = useState(viaje.cuentaEspejoUrl || '');
  
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isUpdatingDocs, setIsUpdatingDocs] = useState(false);
  
  const handleUpdateStatus = async () => {
    setIsUpdatingStatus(true);
    const result = await updateViajeStatus(viaje.id, estatus, eta, currentUserRole);
    if (!result.success) {
      alert("Error actualizando estatus: " + result.error);
    }
    setIsUpdatingStatus(false);
  };

  const handleUpdateDocs = async () => {
    setIsUpdatingDocs(true);
    const result = await attachDocumentos(viaje.id, cartaPorteUrl, cuentaEspejoUrl, currentUserRole);
    if (!result.success) {
      alert("Error actualizando documentos: " + result.error);
    }
    setIsUpdatingDocs(false);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-4">
      {/* HEADER */}
      <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex justify-between items-center">
        <div>
          <span className="bg-white px-3 py-1 rounded-lg border border-slate-200 font-mono text-xs font-bold text-slate-700 shadow-sm">
            {viaje.id}
          </span>
          <p className="text-xs text-slate-500 mt-2">Cliente: {viaje.clienteId}</p>
        </div>
        <div className="text-right">
          <p className="font-bold text-slate-900">{viaje.contenedor}</p>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 inline-block mt-1">
            {viaje.tipo === 'Full' ? '🚛 FULL' : '🚚 SENCILLO'}
          </span>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* PANEL IZQUIERDO: Estatus y ETA */}
        <div className="space-y-4">
          <h4 className="font-semibold text-slate-900 border-b border-slate-100 pb-2">Control de Ruta</h4>
          
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Estatus Operativo</label>
            <select 
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
              value={estatus}
              onChange={(e) => setEstatus(e.target.value)}
            >
              <option value="Cargando en Terminal">Cargando en Terminal</option>
              <option value="En Tránsito">En Tránsito</option>
              <option value="En Aduana">En Aduana</option>
              <option value="Entregado">Entregado</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">ETA (Llegada Estimada)</label>
            <input 
              type="text"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
              value={eta}
              onChange={(e) => setEta(e.target.value)}
              placeholder="Ej. Hoy 14:30 hrs"
            />
          </div>

          <button 
            onClick={handleUpdateStatus}
            disabled={isUpdatingStatus}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2 px-4 rounded-lg transition-colors flex justify-center items-center gap-2 disabled:opacity-50"
          >
            {isUpdatingStatus ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Actualizar Ruta
          </button>
        </div>

        {/* PANEL DERECHO: Documentos y GPS */}
        <div className="space-y-4">
          <h4 className="font-semibold text-slate-900 border-b border-slate-100 pb-2">Documentos y Telemetría</h4>
          
          <div>
            <label className="flex items-center gap-1 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              <FileText className="w-3 h-3" /> URL Carta Porte (PDF)
            </label>
            <input 
              type="url"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400"
              value={cartaPorteUrl}
              onChange={(e) => setCartaPorteUrl(e.target.value)}
              placeholder="https://storage.googleapis.com/..."
            />
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              <Map className="w-3 h-3" /> URL GPS (Cuenta Espejo)
            </label>
            <input 
              type="url"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400"
              value={cuentaEspejoUrl}
              onChange={(e) => setCuentaEspejoUrl(e.target.value)}
              placeholder="https://gps.morflogistics.com/share/..."
            />
          </div>

          <button 
            onClick={handleUpdateDocs}
            disabled={isUpdatingDocs}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold py-2 px-4 rounded-lg transition-colors flex justify-center items-center gap-2 disabled:opacity-50"
          >
            {isUpdatingDocs ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
            Inyectar Enlaces al Cliente
          </button>
        </div>

      </div>
    </div>
  );
}
