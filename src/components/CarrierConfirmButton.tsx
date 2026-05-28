"use client";

import { useState } from 'react';
import { confirmarEntregaTransportista } from '@/app/actions/invitaciones';
import { CheckCircle2, Loader2, Truck } from 'lucide-react';

interface Props {
  token: string;
  viajeId: string;
  alreadyConfirmed: boolean;
  firmaInfo?: { receptor: string; timestamp: string; observaciones?: string | null } | null;
}

export default function CarrierConfirmButton({ token, viajeId, alreadyConfirmed, firmaInfo }: Props) {
  const [receptor, setReceptor] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(alreadyConfirmed);
  const [firma, setFirma] = useState(firmaInfo);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const handleConfirm = async () => {
    if (!receptor.trim()) return;
    setIsSubmitting(true);
    setError(null);
    const result = await confirmarEntregaTransportista(token, receptor, observaciones || undefined);
    setIsSubmitting(false);
    if (result.success) {
      setFirma({ receptor: receptor.trim(), timestamp: new Date().toISOString(), observaciones: observaciones.trim() || null });
      setConfirmed(true);
      setShowForm(false);
    } else {
      setError(result.error ?? 'Error al confirmar entrega.');
    }
  };

  if (confirmed && firma) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <p className="font-bold text-emerald-800">Entrega Confirmada</p>
            <p className="text-xs text-emerald-600">{new Date(firma.timestamp).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</p>
          </div>
        </div>
        <div className="space-y-1 text-sm">
          <p className="text-emerald-700"><span className="font-semibold">Receptor:</span> {firma.receptor}</p>
          {firma.observaciones && <p className="text-emerald-600"><span className="font-semibold">Observaciones:</span> {firma.observaciones}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 rounded-2xl p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center">
          <Truck className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="font-bold text-white">Confirmación de Entrega</p>
          <p className="text-xs text-slate-400">Registra la entrega física de la mercancía en destino</p>
        </div>
      </div>

      {!showForm ? (
        <button
          onClick={() => setShowForm(true)}
          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5" /> Confirmar entrega de mercancía
        </button>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
              Nombre de quien recibe *
            </label>
            <input
              type="text"
              value={receptor}
              onChange={e => setReceptor(e.target.value)}
              placeholder="Nombre completo del receptor"
              className="w-full px-4 py-3 bg-slate-800 border border-slate-600 text-white placeholder-slate-500 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              autoFocus
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
              Observaciones <span className="font-normal normal-case">(opcional)</span>
            </label>
            <textarea
              value={observaciones}
              onChange={e => setObservaciones(e.target.value)}
              placeholder="Condiciones de la carga, novedades en la entrega..."
              rows={2}
              className="w-full px-4 py-3 bg-slate-800 border border-slate-600 text-white placeholder-slate-500 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>
          {error && <p className="text-red-400 text-xs">{error}</p>}
          <div className="flex gap-3">
            <button onClick={() => setShowForm(false)} className="flex-1 py-3 rounded-xl border border-slate-600 text-slate-300 font-semibold hover:bg-slate-800 transition-colors text-sm">
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              disabled={isSubmitting || !receptor.trim()}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Confirmar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
