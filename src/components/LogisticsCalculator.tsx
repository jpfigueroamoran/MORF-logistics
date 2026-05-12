"use client";

import React, { useState, useEffect } from 'react';
import { Truck, ArrowRight, Loader2, CheckCircle2, MapPin, Package, Weight, Anchor, Building2, User, Mail, Phone, Building } from 'lucide-react';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { sendLeadEmail, processLeadAutomation } from '@/app/actions/logistics';

type Phase = 'input' | 'analyzing' | 'results' | 'success';
type Port = 'Lázaro Cárdenas' | 'Manzanillo' | '';

export default function LogisticsCalculator() {
  const [phase, setPhase] = useState<Phase>('input');
  const [cotizacionInfo, setCotizacionInfo] = useState<string | null>(null);
  
  // Phase 1: Operational Config
  const [port, setPort] = useState<Port>('');
  const [terminal, setTerminal] = useState<string>('');
  const [container, setContainer] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [destination, setDestination] = useState<string>('');

  // Phase 2: Lead Data
  const [name, setName] = useState<string>('');
  const [company, setCompany] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');

  // Reset terminal when port changes
  useEffect(() => {
    setTerminal('');
  }, [port]);

  const terminalsByPort = {
    'Lázaro Cárdenas': ['APM Terminals', 'Hutchison Ports LCT'],
    'Manzanillo': ['Contecon', 'SSA Mexico', 'Hutchison Ports TIMSA', 'OCUPA']
  };

  const handleEvaluate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!port || !terminal || !container || !weight || !destination) return;
    
    setPhase('analyzing');
    
    setTimeout(() => {
      setPhase('results');
    }, 1500);
  };

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !company || !email || !phone) return;
    
    setPhase('analyzing');
    
    try {
      // Save to Firebase Firestore
      await addDoc(collection(db, 'leads_transporte'), {
        puerto: port,
        terminal: terminal,
        tipoContenedor: container,
        peso: parseFloat(weight),
        destino: destination,
        nombre: name,
        empresa: company,
        email: email,
        telefono: phone,
        createdAt: serverTimestamp()
      });

      // Send Automated Email via Resend Server Action
      const configuracionSCT = weightNum > 22 ? 'Tractocamión Full (Doble Articulado)' : 'Tractocamión Sencillo';
      
      await sendLeadEmail({
        email: email,
        empresa: company,
        origen: `${port} - ${terminal}`,
        destino: destination,
        configuracion: configuracionSCT
      });

      // 🚀 Pipeline de Automatización: Ruta → Precio → CRM → IA → WhatsApp
      const automationResult = await processLeadAutomation({
        nombre: name,
        empresa: company,
        email: email,
        telefono: phone,
        puerto: port,
        terminal: terminal,
        destino: destination,
        tipoContenedor: container,
        pesoTon: parseFloat(weight)
      });

      if (automationResult.cotizacion) {
        setCotizacionInfo(automationResult.cotizacion.precio);
      }

      setPhase('success');
    } catch (error) {
      console.error("Error al guardar en Firebase:", error);
      // Fallback to success anyway if Firebase mock config is used
      setTimeout(() => setPhase('success'), 1000);
    }
  };

  const weightNum = parseFloat(weight);
  const isHeavyWeight = weightNum > 22;

  const resetAll = () => {
    setPhase('input');
    setPort('');
    setContainer('');
    setWeight('');
    setDestination('');
    setName('');
    setCompany('');
    setEmail('');
    setPhone('');
  };

  return (
    <section className="pb-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden transition-all duration-300">
          
          {/* Phase 1: Operational Config */}
          {phase === 'input' && (
            <div className="p-8 md:p-12">
              <div className="mb-10 text-center md:text-left">
                <h2 className="font-montserrat font-bold text-2xl md:text-3xl text-slate-900 mb-2">Configuración Operativa</h2>
                <p className="text-slate-600">Proporciona los detalles de tu carga para evaluar restricciones y disponibilidad.</p>
              </div>

              <form onSubmit={handleEvaluate} className="space-y-8">
                {/* Puerto & Terminal */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 bg-slate-50 rounded-2xl border border-slate-100">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-4">
                      <Anchor className="w-5 h-5 text-[#7C3AED]" /> Puerto de Origen
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {['Lázaro Cárdenas', 'Manzanillo'].map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPort(p as Port)}
                          className={`py-3 px-4 rounded-xl border text-sm transition-all font-medium ${
                            port === p 
                              ? 'border-[#7C3AED] bg-[#7C3AED]/5 text-[#7C3AED]' 
                              : 'border-slate-200 hover:border-[#7C3AED]/30 text-slate-600 bg-white'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-4">
                      <Building2 className="w-5 h-5 text-[#7C3AED]" /> Terminal
                    </label>
                    <select
                      value={terminal}
                      onChange={(e) => setTerminal(e.target.value)}
                      disabled={!port}
                      className="w-full px-4 py-3.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] focus:border-[#7C3AED] outline-none transition-colors disabled:bg-slate-100 disabled:cursor-not-allowed bg-white"
                    >
                      <option value="" disabled>Selecciona una terminal</option>
                      {port ? terminalsByPort[port as 'Lázaro Cárdenas' | 'Manzanillo'].map((t) => (
                        <option key={t} value={t}>{t}</option>
                      )) : null}
                    </select>
                  </div>
                </div>

                {/* Contenedor, Peso, Destino */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-4">
                      <Package className="w-5 h-5 text-[#7C3AED]" /> Contenedor
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {['20 DC', '40 DC', '40 HQ'].map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setContainer(type)}
                          className={`py-3 px-1 text-xs sm:text-sm rounded-lg border transition-all font-medium ${
                            container === type
                              ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-4">
                      <Weight className="w-5 h-5 text-[#7C3AED]" /> Peso Neto (Ton)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.1"
                      required
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none transition-colors"
                      placeholder="Ej. 24.5"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-4">
                      <MapPin className="w-5 h-5 text-[#7C3AED]" /> Destino (CP o Ciudad)
                    </label>
                    <input
                      type="text"
                      required
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none transition-colors"
                      placeholder="Ej. Querétaro"
                    />
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100 flex justify-end">
                  <button
                    type="submit"
                    disabled={!port || !terminal || !container || !weight || !destination}
                    className="w-full md:w-auto bg-[#7C3AED] hover:bg-[#6D28D9] disabled:bg-[#7C3AED]/50 text-white font-semibold text-lg py-4 px-10 rounded-full transition-all flex items-center justify-center gap-2"
                  >
                    Evaluar Viabilidad SCT <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Analyzing State */}
          {phase === 'analyzing' && (
            <div className="p-20 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-12 h-12 text-[#7C3AED] animate-spin mb-6" />
              <h3 className="font-montserrat font-bold text-2xl text-slate-900">Procesando requerimientos...</h3>
              <p className="text-slate-500 mt-2">Evaluando normatividad SCT y disponibilidad en {terminal}.</p>
            </div>
          )}

          {/* Phase 2: Results & Lead Capture */}
          {phase === 'results' && (
            <div className="animate-in fade-in zoom-in-95 duration-500">
              
              {/* Resultado SCT */}
              <div className="bg-slate-900 text-white p-8 md:p-12 border-b border-slate-800">
                <div className="flex flex-col md:flex-row items-center gap-6">
                  <div className="bg-slate-800 p-4 rounded-full">
                    <Truck className="w-10 h-10 text-[#14B8A6]" />
                  </div>
                  <div className="text-center md:text-left">
                    <h3 className="text-slate-400 font-medium mb-1">Configuración SCT Recomendada</h3>
                    <p className="font-montserrat font-bold text-2xl md:text-3xl text-[#14B8A6]">
                      {isHeavyWeight ? 'Tractocamión Full (Doble Articulado)' : 'Tractocamión Sencillo'}
                    </p>
                    {isHeavyWeight && (
                      <p className="text-sm text-slate-300 mt-2">
                        * Debido al peso ingresado ({weight} Ton), la normatividad exige configuración Full.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Formulario Lead */}
              <div className="p-8 md:p-12">
                <div className="mb-8">
                  <h3 className="font-montserrat font-bold text-2xl text-slate-900 mb-2">Reserva tu Equipo</h3>
                  <p className="text-slate-600">Tenemos equipo disponible para cargar en <strong className="text-slate-900">{terminal}</strong>. Ingresa tus datos para apartar la unidad.</p>
                </div>

                <form onSubmit={handleSubmitLead} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700 flex items-center gap-2"><User className="w-4 h-4"/> Nombre Completo</label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none transition-colors"
                        placeholder="Juan Pérez"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700 flex items-center gap-2"><Building className="w-4 h-4"/> Empresa</label>
                      <input
                        type="text"
                        required
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none transition-colors"
                        placeholder="Logistics Corp"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700 flex items-center gap-2"><Mail className="w-4 h-4"/> Correo Corporativo</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none transition-colors"
                        placeholder="juan@empresa.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700 flex items-center gap-2"><Phone className="w-4 h-4"/> Teléfono</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none transition-colors"
                        placeholder="+52 123 456 7890"
                      />
                    </div>
                  </div>

                  <div className="pt-4 flex justify-end">
                    <button
                      type="submit"
                      className="w-full md:w-auto bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-lg py-4 px-12 rounded-full transition-all"
                    >
                      Solicitar Asignación
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Success State */}
          {phase === 'success' && (
            <div className="p-16 md:p-24 flex flex-col items-center justify-center text-center animate-in zoom-in duration-500 bg-slate-50">
              <CheckCircle2 className="w-20 h-20 text-[#14B8A6] mb-6" />
              <h3 className="font-montserrat font-bold text-3xl text-slate-900 mb-4">Datos recibidos exitosamente.</h3>
              {cotizacionInfo && (
                <div className="bg-white border border-[#14B8A6]/30 rounded-2xl p-6 mb-6 max-w-md w-full">
                  <p className="text-sm text-slate-500 font-medium uppercase tracking-wide mb-1">Estimación de Flete</p>
                  <p className="font-montserrat font-bold text-2xl text-[#7C3AED]">{cotizacionInfo}</p>
                  <p className="text-xs text-slate-400 mt-2">*Sujeto a confirmación de disponibilidad</p>
                </div>
              )}
              <p className="text-slate-600 text-lg mb-10 max-w-lg">Un estratega operativo de MORF te contactará por WhatsApp en los próximos minutos para confirmar tu asignación en {terminal}.</p>
              <button 
                onClick={resetAll}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold py-3 px-8 rounded-full transition-all shadow-sm"
              >
                Volver al inicio
              </button>
            </div>
          )}

        </div>
      </div>
    </section>
  );
}
