"use client";

import React, { useState } from 'react';
import { Send, CheckCircle2 } from 'lucide-react';

export default function LeadForm() {
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>('idle');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    
    // Simulate API call
    setTimeout(() => {
      setStatus('success');
      // Reset form after 3 seconds
      setTimeout(() => setStatus('idle'), 5000);
    }, 1500);
  };

  return (
    <section className="py-20 bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl shadow-md p-8 sm:p-12 border border-slate-100">
          <div className="text-center mb-10">
            <h2 className="font-montserrat font-bold text-3xl text-slate-900 mb-4">Solicita Asignación de Equipo</h2>
            <p className="text-slate-600">Completa los detalles de tu requerimiento y un estratega logístico te contactará para confirmar disponibilidad.</p>
          </div>

          {status === 'success' ? (
            <div className="flex flex-col items-center justify-center py-12 text-center animate-in fade-in zoom-in duration-300">
              <CheckCircle2 className="w-16 h-16 text-teal-500 mb-6" />
              <h3 className="font-montserrat font-bold text-2xl text-slate-900 mb-2">¡Datos recibidos!</h3>
              <p className="text-slate-600">Un estratega te contactará en breve.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="name" className="block text-sm font-medium text-slate-700">Nombre</label>
                  <input
                    type="text"
                    id="name"
                    required
                    className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-colors bg-slate-50 focus:bg-white"
                    placeholder="Tu nombre completo"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="company" className="block text-sm font-medium text-slate-700">Empresa / Forwarder</label>
                  <input
                    type="text"
                    id="company"
                    required
                    className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-colors bg-slate-50 focus:bg-white"
                    placeholder="Nombre de la empresa"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="email" className="block text-sm font-medium text-slate-700">Correo Electrónico</label>
                  <input
                    type="email"
                    id="email"
                    required
                    className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-colors bg-slate-50 focus:bg-white"
                    placeholder="correo@empresa.com"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="phone" className="block text-sm font-medium text-slate-700">Teléfono / WhatsApp</label>
                  <input
                    type="tel"
                    id="phone"
                    required
                    className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-colors bg-slate-50 focus:bg-white"
                    placeholder="+52 (000) 000 0000"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
                <div className="space-y-2">
                  <label htmlFor="origin" className="block text-sm font-medium text-slate-700">Puerto de Origen</label>
                  <select
                    id="origin"
                    required
                    defaultValue=""
                    className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-colors bg-slate-50 focus:bg-white appearance-none cursor-pointer"
                  >
                    <option value="" disabled>Selecciona un puerto...</option>
                    <option value="lazaro">Lázaro Cárdenas</option>
                    <option value="manzanillo">Manzanillo</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="destination" className="block text-sm font-medium text-slate-700">Destino Final (Ciudad/CP)</label>
                  <input
                    type="text"
                    id="destination"
                    required
                    className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-colors bg-slate-50 focus:bg-white"
                    placeholder="Ej. CDMX, 06000"
                  />
                </div>
              </div>

              <div className="pt-6">
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white font-semibold text-lg py-4 px-8 rounded-full transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                >
                  {status === 'submitting' ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <>
                      <span>Solicitar Asignación</span>
                      <Send className="w-5 h-5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
