"use client";

import React, { useState } from 'react';
import { updateViajeStatus, attachDocumentos, startTrip, Viaje } from '@/app/actions/operations';
import { type UserRole } from '@/lib/tripConstants';
import { FileText, Map, Loader2, CheckCircle, Save, Rocket, AlertCircle } from 'lucide-react';

interface ViajeOperativoCardProps {
  viaje: Viaje;
  currentUserRole: UserRole;
}

function isValidUrl(str: string) {
  try { new URL(str); return true; } catch { return false; }
}

export default function ViajeOperativoCard({ viaje, currentUserRole }: ViajeOperativoCardProps) {
  const [estatus, setEstatus] = useState(viaje.estatus);
  const [eta, setEta] = useState(viaje.eta ?? '');
  const [cartaPorteUrl, setCartaPorteUrl] = useState(viaje.cartaPorteUrl || '');
  const [cuentaEspejoUrl, setCuentaEspejoUrl] = useState(viaje.cuentaEspejoUrl || '');
  const [urlError, setUrlError] = useState<string | null>(null);

  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isUpdatingDocs, setIsUpdatingDocs] = useState(false);
  const [isStartingTrip, setIsStartingTrip] = useState(false);
  const [tripStarted, setTripStarted] = useState(viaje.estatus === 'En Tránsito');
  const [actionError, setActionError] = useState<string | null>(null);

  const handleUpdateStatus = async () => {
    setIsUpdatingStatus(true);
    setActionError(null);
    const result = await updateViajeStatus(viaje.id, estatus, eta, currentUserRole);
    if (!result.success) setActionError(result.error ?? 'Error actualizando estatus');
    setIsUpdatingStatus(false);
  };

  const handleUpdateDocs = async () => {
    if (cuentaEspejoUrl && !isValidUrl(cuentaEspejoUrl)) {
      setUrlError('La URL de GPS no es válida. Incluye https://');
      return;
    }
    setUrlError(null);
    setIsUpdatingDocs(true);
    setActionError(null);
    const result = await attachDocumentos(viaje.id, cartaPorteUrl, cuentaEspejoUrl, currentUserRole);
    if (!result.success) setActionError(result.error ?? 'Error actualizando documentos');
    setIsUpdatingDocs(false);
  };

  const handleStartTrip = async () => {
    if (!cuentaEspejoUrl) {
      setUrlError('Debes ingresar el link de rastreo GPS antes de iniciar la ruta.');
      return;
    }
    if (!isValidUrl(cuentaEspejoUrl)) {
      setUrlError('La URL de GPS no es válida. Incluye https://');
      return;
    }
    setUrlError(null);
    setIsStartingTrip(true);
    setActionError(null);
    const result = await startTrip(viaje.id, cuentaEspejoUrl, currentUserRole);
    if (result.success) {
      setTripStarted(true);
      setEstatus('En Tránsito');
    } else {
      setActionError(result.error ?? 'Error al iniciar ruta');
    }
    setIsStartingTrip(false);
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

      {/* ERROR BANNER */}
      {actionError && (
        <div className="mx-6 mt-4 flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm font-medium px-4 py-3 rounded-xl">
          <AlertCircle className="w-4 h-4 shrink-0" /> {actionError}
        </div>
      )}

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
              <option value="En asignación de unidad">En asignación de unidad</option>
              <option value="Cargando en Terminal">Cargando en Terminal</option>
              <option value="En Tránsito">En Tránsito</option>
              <option value="En Aduana">En Aduana</option>
              <option value="Documentación Recibida">Documentación Recibida</option>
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
              <Map className="w-3 h-3 text-teal-500" /> Link de Rastreo GPS (Cuenta Espejo)
            </label>
            <input
              type="url"
              className={`w-full bg-slate-50 border rounded-lg px-3 py-2 text-sm text-slate-900 outline-none transition-colors ${
                urlError ? 'border-red-300 focus:ring-red-300' : 'border-slate-200 focus:border-teal-400 focus:ring-1 focus:ring-teal-400'
              }`}
              value={cuentaEspejoUrl}
              onChange={(e) => { setCuentaEspejoUrl(e.target.value); setUrlError(null); }}
              placeholder="https://gps.beyondgps.com/share/..."
            />
            {urlError && (
              <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {urlError}
              </p>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleUpdateDocs}
              disabled={isUpdatingDocs}
              className="flex-1 bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold py-2 px-3 rounded-lg transition-colors flex justify-center items-center gap-2 disabled:opacity-50"
            >
              {isUpdatingDocs ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              Inyectar
            </button>

            {/* INICIANDO RUTA — Solo activo si no está en tránsito aún */}
            {tripStarted ? (
              <div className="flex-1 flex items-center justify-center gap-2 bg-teal-50 border border-teal-200 text-teal-700 text-sm font-bold py-2 px-3 rounded-lg">
                <CheckCircle className="w-4 h-4" /> En Tránsito
              </div>
            ) : (
              <button
                onClick={handleStartTrip}
                disabled={isStartingTrip}
                className="flex-1 bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-bold py-2 px-3 rounded-lg transition-colors flex justify-center items-center gap-2 disabled:opacity-50"
              >
                {isStartingTrip ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Iniciando...</>
                ) : (
                  <><Rocket className="w-4 h-4" /> Iniciando Ruta</>
                )}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
