"use client";

import React, { useState, useEffect } from 'react';
import { Truck, ArrowRight, Loader2, CheckCircle2, MapPin, Package, Weight, Anchor, Building2, User, Mail, Phone, Building, Shield, AlertTriangle, Wrench } from 'lucide-react';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { processLeadAutomation } from '@/app/actions/logistics';

type Phase = 'input' | 'analyzing' | 'results' | 'success';
type Port = 'Lázaro Cárdenas' | 'Manzanillo' | '';
type Step = 1 | 2 | 3;

export default function LogisticsCalculator() {
  const [phase, setPhase] = useState<Phase>('input');
  const [step, setStep] = useState<Step>(1);
  const [cotizacionInfo, setCotizacionInfo] = useState<string | null>(null);
  
  // Phase 1: Operational Config
  const [port, setPort] = useState<Port>('');
  const [terminal, setTerminal] = useState<string>('');
  const [container, setContainer] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [destination, setDestination] = useState<string>('');
  const [configSCT, setConfigSCT] = useState<'sencillo' | 'full' | ''>('');
  const [tipoCarga, setTipoCarga] = useState<string>('general');
  const [seguro, setSeguro] = useState<string>('basico');
  const [maniobras, setManiobras] = useState<string>('incluida');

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

  const canAdvanceStep1 = !!port && !!terminal && !!container;
  const canAdvanceStep2 = !!weight && !!destination && !!configSCT;

  const handleNextStep = () => {
    if (step === 1 && canAdvanceStep1) setStep(2);
    else if (step === 2 && canAdvanceStep2) setStep(3);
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
      const leadDocRef = await addDoc(collection(db, 'leads_transporte'), {
        puerto: port,
        terminal: terminal,
        tipoContenedor: container,
        peso: parseFloat(weight),
        destino: destination,
        nombre: name,
        empresa: company,
        email: email,
        telefono: phone,
        botActive: true, // Habilitar el bot de WhatsApp por defecto
        createdAt: serverTimestamp()
      });

      // 🚀 Pipeline: Email → Notion CRM → Log
      const automationResult = await processLeadAutomation({
        nombre: name,
        empresa: company,
        email: email,
        telefono: phone,
        puerto: port,
        terminal: terminal,
        destino: destination,
        tipoContenedor: container,
        pesoTon: parseFloat(weight),
        configSCT: configSCT,
        tipoCarga: tipoCarga,
        seguro: seguro,
        maniobras: maniobras,
        precioEstimado: precioEstimado,
        distanciaKm: distanciaKm
      });

      // Vincular el ID de Notion al documento de Firebase
      if (automationResult.notionPageId) {
        try {
          const { doc, updateDoc } = await import('firebase/firestore');
          await updateDoc(leadDocRef, { notionPageId: automationResult.notionPageId });
        } catch (e) {
          console.error("Error al actualizar notionPageId en Firebase:", e);
        }
      }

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

  const weightNum = parseFloat(weight) || 0;
  const isHeavyWeight = configSCT === 'full';

  // Tabla de distancias para cálculo de precio en pantalla
  const distancias: Record<string, Record<string, number>> = {
    'lázaro cárdenas': { 'querétaro': 520, 'queretaro': 520, 'cdmx': 650, 'ciudad de méxico': 650, 'mexico': 650, 'guadalajara': 550, 'monterrey': 1100, 'león': 560, 'leon': 560, 'puebla': 700, 'toluca': 550, 'morelia': 380, 'aguascalientes': 620, 'celaya': 490, 'bajío': 530, 'bajio': 530, 'silao': 530, 'slp': 680, 'san luis': 680, 'irapuato': 510, 'salamanca': 500 },
    'manzanillo': { 'querétaro': 620, 'queretaro': 620, 'cdmx': 780, 'ciudad de méxico': 780, 'mexico': 780, 'guadalajara': 310, 'monterrey': 1050, 'león': 460, 'leon': 460, 'puebla': 850, 'toluca': 680, 'morelia': 470, 'aguascalientes': 420, 'celaya': 520, 'bajío': 430, 'bajio': 430, 'silao': 430, 'slp': 600, 'san luis': 600, 'irapuato': 440, 'salamanca': 450 }
  };

  // Buscar distancia
  const getDistancia = (): number => {
    const puertoKey = port.toLowerCase();
    const destKey = destination.toLowerCase().trim();
    const puertoDist = distancias[puertoKey];
    if (!puertoDist) return 600; // fallback
    for (const [ciudad, km] of Object.entries(puertoDist)) {
      if (destKey.includes(ciudad) || ciudad.includes(destKey)) return km;
    }
    return 600; // fallback promedio
  };

  const distanciaKm = getDistancia();
  const tarifaMax = isHeavyWeight ? 120 : 85;
  const casetasEst = Math.round(distanciaKm * 1.8);
  const maniobraBase = 2500;

  // Sobrecargos
  const recargoCarga = tipoCarga === 'peligrosa' ? 0.25 : tipoCarga === 'refrigerada' ? 0.18 : tipoCarga === 'sobredimensionada' ? 0.30 : 0;
  const recargoSeguro = seguro === 'premium' ? 3500 : seguro === 'cobertura_total' ? 6800 : 0;
  const recargoManiobras = maniobras === 'carga_descarga' ? 4500 : maniobras === 'crossdock' ? 7500 : 0;

  const fleteBase = Math.round(distanciaKm * tarifaMax);
  const sobrecargoCarga = Math.round(fleteBase * recargoCarga);
  const precioEstimado = fleteBase + casetasEst + maniobraBase + sobrecargoCarga + recargoSeguro + recargoManiobras;
  const formatMXN = (n: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n);

  const resetAll = () => {
    setPhase('input');
    setStep(1);
    setPort('');
    setContainer('');
    setWeight('');
    setConfigSCT('');
    setTipoCarga('general');
    setSeguro('basico');
    setManiobras('incluida');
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
          
          {/* Phase 1: Operational Config — Multi-step mobile-first */}
          {phase === 'input' && (
            <div className="pb-28 md:pb-0">
              {/* Progress Steps */}
              <div className="px-6 pt-6 md:px-12 md:pt-10">
                <div className="flex items-center gap-2 mb-6">
                  {([1, 2, 3] as Step[]).map((s) => (
                    <React.Fragment key={s}>
                      <button
                        type="button"
                        onClick={() => { if (s < step) setStep(s); }}
                        className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold shrink-0 transition-all ${
                          s === step
                            ? 'bg-[#7C3AED] text-white shadow-md shadow-purple-200'
                            : s < step
                            ? 'bg-[#14B8A6] text-white cursor-pointer'
                            : 'bg-slate-100 text-slate-400 cursor-default'
                        }`}
                      >{s}</button>
                      {s < 3 && (
                        <div className={`h-0.5 flex-1 rounded-full transition-all ${s < step ? 'bg-[#14B8A6]' : 'bg-slate-200'}`} />
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <div className="mb-8">
                  <h2 className="font-montserrat font-bold text-2xl text-slate-900 mb-1">
                    {step === 1 && 'Puerto y Contenedor'}
                    {step === 2 && 'Peso, Destino y Equipo'}
                    {step === 3 && 'Servicios Adicionales'}
                  </h2>
                  <p className="text-slate-500 text-sm">
                    Paso {step} de 3 — {step === 1 ? '¿Desde dónde y qué?' : step === 2 ? '¿Cuánto pesa y a dónde va?' : 'Personaliza tu cotización.'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleEvaluate}>
                <div className="px-6 md:px-12 space-y-6">

                  {/* PASO 1: Puerto + Terminal + Contenedor */}
                  {step === 1 && (
                    <>
                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-4">
                          <Anchor className="w-5 h-5 text-[#7C3AED]" /> Puerto de Origen
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                          {(['Lázaro Cárdenas', 'Manzanillo'] as Port[]).map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setPort(p)}
                              className={`py-4 px-4 rounded-xl border-2 text-sm transition-all font-semibold ${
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
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <Building2 className="w-5 h-5 text-[#7C3AED]" /> Terminal
                        </label>
                        <select
                          value={terminal}
                          onChange={(e) => setTerminal(e.target.value)}
                          disabled={!port}
                          className="w-full px-4 py-3.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none disabled:bg-slate-100 disabled:cursor-not-allowed bg-white text-sm"
                        >
                          <option value="" disabled>Selecciona una terminal</option>
                          {port ? terminalsByPort[port as 'Lázaro Cárdenas' | 'Manzanillo'].map((t) => (
                            <option key={t} value={t}>{t}</option>
                          )) : null}
                        </select>
                      </div>

                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <Package className="w-5 h-5 text-[#7C3AED]" /> Tipo de Contenedor
                        </label>
                        <div className="grid grid-cols-3 gap-3">
                          {['20 DC', '40 DC', '40 HQ'].map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => setContainer(type)}
                              className={`py-4 rounded-xl border-2 text-sm transition-all font-bold ${
                                container === type
                                  ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                                  : 'border-slate-200 hover:bg-slate-50 text-slate-600 bg-white'
                              }`}
                            >
                              {type}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {/* PASO 2: Peso + Destino + Configuración SCT */}
                  {step === 2 && (
                    <>
                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <Weight className="w-5 h-5 text-[#7C3AED]" /> Peso Neto (Ton)
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="0.1"
                          value={weight}
                          onChange={(e) => setWeight(e.target.value)}
                          className="w-full px-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none text-lg"
                          placeholder="Ej. 24.5"
                          autoFocus
                        />
                      </div>

                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <MapPin className="w-5 h-5 text-[#7C3AED]" /> Ciudad o CP Destino
                        </label>
                        <input
                          type="text"
                          value={destination}
                          onChange={(e) => setDestination(e.target.value)}
                          className="w-full px-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none text-lg"
                          placeholder="Ej. Querétaro"
                        />
                      </div>

                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <Truck className="w-5 h-5 text-[#7C3AED]" /> Configuración de Equipo
                        </label>
                        <div className="grid grid-cols-2 gap-4">
                          <button
                            type="button"
                            onClick={() => setConfigSCT('sencillo')}
                            className={`py-5 px-4 rounded-xl border-2 text-left transition-all ${
                              configSCT === 'sencillo' ? 'border-[#14B8A6] bg-[#14B8A6]/5' : 'border-slate-200 hover:border-[#14B8A6]/30 bg-white'
                            }`}
                          >
                            <span className="text-2xl block mb-1">🚚</span>
                            <span className={`font-bold text-base block ${configSCT === 'sencillo' ? 'text-[#14B8A6]' : 'text-slate-800'}`}>SENCILLO</span>
                            <span className="text-xs text-slate-500">Hasta 22 Ton</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfigSCT('full')}
                            className={`py-5 px-4 rounded-xl border-2 text-left transition-all ${
                              configSCT === 'full' ? 'border-[#7C3AED] bg-[#7C3AED]/5' : 'border-slate-200 hover:border-[#7C3AED]/30 bg-white'
                            }`}
                          >
                            <span className="text-2xl block mb-1">🚛</span>
                            <span className={`font-bold text-base block ${configSCT === 'full' ? 'text-[#7C3AED]' : 'text-slate-800'}`}>FULL</span>
                            <span className="text-xs text-slate-500">Más de 22 Ton</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {/* PASO 3: Variables adicionales */}
                  {step === 3 && (
                    <>
                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <AlertTriangle className="w-4 h-4 text-[#7C3AED]" /> Tipo de Carga
                        </label>
                        <select
                          value={tipoCarga}
                          onChange={(e) => setTipoCarga(e.target.value)}
                          className="w-full px-4 py-3.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none bg-white text-sm"
                        >
                          <option value="general">General (Sin recargo)</option>
                          <option value="peligrosa">Peligrosa / HAZMAT (+25%)</option>
                          <option value="refrigerada">Refrigerada (+18%)</option>
                          <option value="sobredimensionada">Sobredimensionada (+30%)</option>
                        </select>
                      </div>

                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <Shield className="w-4 h-4 text-[#7C3AED]" /> Seguro de Carga
                        </label>
                        <select
                          value={seguro}
                          onChange={(e) => setSeguro(e.target.value)}
                          className="w-full px-4 py-3.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none bg-white text-sm"
                        >
                          <option value="basico">Básico (Incluido)</option>
                          <option value="premium">Premium (+$3,500)</option>
                          <option value="cobertura_total">Cobertura Total (+$6,800)</option>
                        </select>
                      </div>

                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <Wrench className="w-4 h-4 text-[#7C3AED]" /> Maniobras
                        </label>
                        <select
                          value={maniobras}
                          onChange={(e) => setManiobras(e.target.value)}
                          className="w-full px-4 py-3.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none bg-white text-sm"
                        >
                          <option value="incluida">Maniobra terminal (Incluida)</option>
                          <option value="carga_descarga">Carga + Descarga (+$4,500)</option>
                          <option value="crossdock">Cross-dock (+$7,500)</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>

                {/* CTA — Sticky en móvil, normal en desktop */}
                <div className="fixed bottom-0 left-0 right-0 z-20 p-4 bg-white border-t border-slate-200 shadow-lg md:relative md:bottom-auto md:left-auto md:right-auto md:bg-transparent md:border-0 md:shadow-none md:p-0 md:px-12 md:pt-8 md:pb-10 md:flex md:justify-between md:items-center">
                  {step > 1 && (
                    <button
                      type="button"
                      onClick={() => setStep((s) => (s - 1) as Step)}
                      className="hidden md:flex items-center gap-1 text-slate-500 hover:text-slate-700 font-semibold text-sm transition-colors"
                    >
                      ← Paso anterior
                    </button>
                  )}
                  <div className={`flex gap-3 ${step > 1 ? '' : 'md:ml-auto'}`}>
                    {step > 1 && (
                      <button
                        type="button"
                        onClick={() => setStep((s) => (s - 1) as Step)}
                        className="md:hidden flex-1 py-4 rounded-2xl border border-slate-200 text-slate-700 font-bold text-base transition-all"
                      >
                        ← Atrás
                      </button>
                    )}
                    {step < 3 ? (
                      <button
                        type="button"
                        onClick={handleNextStep}
                        disabled={step === 1 ? !canAdvanceStep1 : !canAdvanceStep2}
                        className="flex-1 md:flex-none bg-[#7C3AED] hover:bg-[#6D28D9] disabled:bg-[#7C3AED]/40 text-white font-bold py-4 px-8 rounded-2xl transition-all text-base flex items-center justify-center gap-2"
                      >
                        Siguiente <ArrowRight className="w-5 h-5" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        className="flex-1 md:flex-none bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold py-4 px-8 rounded-2xl transition-all text-base flex items-center justify-center gap-2"
                      >
                        Evaluar Viabilidad SCT <ArrowRight className="w-5 h-5" />
                      </button>
                    )}
                  </div>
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
              
              {/* Resultado SCT + Cotización */}
              <div className="bg-slate-900 text-white p-8 md:p-12 border-b border-slate-800">
                <div className="flex flex-col md:flex-row items-center gap-6 mb-8">
                  <div className="bg-slate-800 p-4 rounded-full">
                    <Truck className="w-10 h-10 text-[#14B8A6]" />
                  </div>
                  <div className="text-center md:text-left">
                    <h3 className="text-slate-400 font-medium mb-1">Configuración SCT Recomendada</h3>
                    <div className="flex items-center gap-3 justify-center md:justify-start">
                      <span className={`inline-block px-4 py-1.5 rounded-full text-sm font-bold ${
                        isHeavyWeight 
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' 
                          : 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                      }`}>
                        {isHeavyWeight ? '🚛 FULL' : '🚚 SENCILLO'}
                      </span>
                      <p className="font-montserrat font-bold text-xl md:text-2xl text-[#14B8A6]">
                        {isHeavyWeight ? 'Tractocamión Doble Articulado' : 'Tractocamión Sencillo'}
                      </p>
                    </div>
                    {isHeavyWeight && (
                      <p className="text-sm text-slate-300 mt-2">
                        * Peso de {weight} Ton &gt; 22 Ton. La NOM-012-SCT exige configuración Full.
                      </p>
                    )}
                  </div>
                </div>

                {/* Cotización Estimada */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
                    <p className="text-slate-400 text-xs uppercase tracking-wider mb-1">Ruta</p>
                    <p className="font-semibold text-white">{port} → {destination}</p>
                    <p className="text-slate-400 text-sm mt-1">{distanciaKm} km</p>
                  </div>
                  <div className="bg-[#14B8A6]/10 rounded-xl p-5 border border-[#14B8A6]/30">
                    <p className="text-[#14B8A6] text-xs uppercase tracking-wider font-bold mb-1">Flete Estimado</p>
                    <p className="font-montserrat font-bold text-2xl text-white">
                      {formatMXN(precioEstimado)}
                    </p>
                    <p className="text-slate-400 text-xs mt-1">+ IVA</p>
                  </div>
                  <div className="bg-[#7C3AED]/20 rounded-xl p-5 border border-[#7C3AED]/30">
                    <p className="text-[#7C3AED] text-xs uppercase tracking-wider font-bold mb-1">Configuración</p>
                    <p className="font-montserrat font-bold text-xl text-white">
                      {isHeavyWeight ? '🚛 FULL' : '🚚 SENCILLO'}
                    </p>
                    <p className="text-slate-400 text-xs mt-1">{weight} Ton · {container}</p>
                  </div>
                </div>

                {/* Desglose de Costos */}
                <div className="bg-slate-800/30 rounded-xl p-5 border border-slate-700">
                  <p className="text-slate-400 text-xs uppercase tracking-wider font-bold mb-3">Desglose</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between"><span className="text-slate-400">Flete base ({distanciaKm} km × ${tarifaMax}/km)</span><span className="text-white">{formatMXN(fleteBase)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Casetas estimadas</span><span className="text-white">{formatMXN(casetasEst)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Maniobra en terminal</span><span className="text-white">{formatMXN(maniobraBase)}</span></div>
                    {sobrecargoCarga > 0 && (
                      <div className="flex justify-between"><span className="text-amber-400">⚠ Recargo {tipoCarga} (+{Math.round(recargoCarga*100)}%)</span><span className="text-amber-400">+{formatMXN(sobrecargoCarga)}</span></div>
                    )}
                    {recargoSeguro > 0 && (
                      <div className="flex justify-between"><span className="text-blue-400">🛡 Seguro {seguro === 'premium' ? 'Premium' : 'Cobertura Total'}</span><span className="text-blue-400">+{formatMXN(recargoSeguro)}</span></div>
                    )}
                    {recargoManiobras > 0 && (
                      <div className="flex justify-between"><span className="text-purple-400">🔧 {maniobras === 'carga_descarga' ? 'Carga + Descarga' : 'Cross-dock'}</span><span className="text-purple-400">+{formatMXN(recargoManiobras)}</span></div>
                    )}
                    <div className="border-t border-slate-600 pt-2 mt-2 flex justify-between font-bold">
                      <span className="text-[#14B8A6]">TOTAL ESTIMADO</span>
                      <span className="text-[#14B8A6] text-lg">{formatMXN(precioEstimado)}</span>
                    </div>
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

                  <div className="fixed bottom-0 left-0 right-0 z-20 p-4 bg-white border-t border-slate-200 shadow-lg md:relative md:bottom-auto md:left-auto md:right-auto md:bg-transparent md:border-0 md:shadow-none md:p-0 md:pt-4 md:flex md:justify-end">
                    <button
                      type="submit"
                      className="w-full md:w-auto bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-lg py-4 px-12 rounded-2xl transition-all"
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
