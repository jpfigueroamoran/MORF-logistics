"use client";

import React, { useState, useEffect } from 'react';
import { Truck, ArrowRight, Loader2, CheckCircle2, MapPin, Package, Weight, Anchor, Building2, User, Mail, Phone, Building, Shield, AlertTriangle, Wrench, CreditCard, FileText, Lock } from 'lucide-react';
import CheckoutPayment from './CheckoutPayment';
import { createViajeFromPortal, type PortalOrderPayload } from '@/app/actions/operations';

type Phase = 'input' | 'analyzing' | 'results' | 'carta_porte' | 'checkout' | 'success';
type Port = 'Lázaro Cárdenas' | 'Manzanillo' | '';
type Step = 1 | 2 | 3;

export default function LogisticsCalculator() {
  const [phase, setPhase] = useState<Phase>('input');
  const [step, setStep] = useState<Step>(1);
  const [cotizacionInfo, setCotizacionInfo] = useState<string | null>(null);
  const [finalViajeId, setFinalViajeId] = useState<string | null>(null);
  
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

  // Phase 2: Lead Data (Now part of Carta Porte / Contact)
  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');

  // Carta Porte Data - Remitente
  const [remitenteRazonSocial, setRemitenteRazonSocial] = useState('');
  const [remitenteRFC, setRemitenteRFC] = useState('');
  const [remitenteCP, setRemitenteCP] = useState('');
  const [remitenteDireccion, setRemitenteDireccion] = useState('');

  // Carta Porte Data - Destinatario
  const [destinatarioRazonSocial, setDestinatarioRazonSocial] = useState('');
  const [destinatarioRFC, setDestinatarioRFC] = useState('');
  const [destinatarioCP, setDestinatarioCP] = useState('');
  const [destinatarioDireccion, setDestinatarioDireccion] = useState('');

  // Mercancía
  const [mercanciaDescripcion, setMercanciaDescripcion] = useState('');
  const [mercanciaValor, setMercanciaValor] = useState('');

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

  const distancias: Record<string, Record<string, number>> = {
    'lázaro cárdenas': { 'querétaro': 520, 'queretaro': 520, 'cdmx': 650, 'ciudad de méxico': 650, 'mexico': 650, 'guadalajara': 550, 'monterrey': 1100, 'león': 560, 'leon': 560, 'puebla': 700, 'toluca': 550, 'morelia': 380, 'aguascalientes': 620, 'celaya': 490, 'bajío': 530, 'bajio': 530, 'silao': 530, 'slp': 680, 'san luis': 680, 'irapuato': 510, 'salamanca': 500 },
    'manzanillo': { 'querétaro': 620, 'queretaro': 620, 'cdmx': 780, 'ciudad de méxico': 780, 'mexico': 780, 'guadalajara': 310, 'monterrey': 1050, 'león': 460, 'leon': 460, 'puebla': 850, 'toluca': 680, 'morelia': 470, 'aguascalientes': 420, 'celaya': 520, 'bajío': 430, 'bajio': 430, 'silao': 430, 'slp': 600, 'san luis': 600, 'irapuato': 440, 'salamanca': 450 }
  };

  const getDistancia = (): number => {
    const puertoKey = port.toLowerCase();
    const destKey = destination.toLowerCase().trim();
    const puertoDist = distancias[puertoKey];
    if (!puertoDist) return 600;
    for (const [ciudad, km] of Object.entries(puertoDist)) {
      if (destKey.includes(ciudad) || ciudad.includes(destKey)) return km;
    }
    return 600;
  };

  const distanciaKm = getDistancia();
  const isHeavyWeight = configSCT === 'full';
  const tarifaMax = isHeavyWeight ? 120 : 85;
  const casetasEst = Math.round(distanciaKm * 1.8);
  const maniobraBase = 2500;
  
  const recargoCarga = tipoCarga === 'peligrosa' ? 0.25 : tipoCarga === 'refrigerada' ? 0.18 : tipoCarga === 'sobredimensionada' ? 0.30 : 0;
  const recargoSeguro = seguro === 'premium' ? 3500 : seguro === 'cobertura_total' ? 6800 : 0;
  const recargoManiobras = maniobras === 'carga_descarga' ? 4500 : maniobras === 'crossdock' ? 7500 : 0;

  const fleteBase = Math.round(distanciaKm * tarifaMax);
  const sobrecargoCarga = Math.round(fleteBase * recargoCarga);
  const precioEstimado = fleteBase + casetasEst + maniobraBase + sobrecargoCarga + recargoSeguro + recargoManiobras;
  const formatMXN = (n: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n);

  const handleGoToCartaPorte = () => {
    setPhase('carta_porte');
  };

  const handleGoToCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    setPhase('checkout');
  };

  const handlePaymentSuccess = async (metodo: string, referencia: string) => {
    setPhase('analyzing'); // Usamos estado analyzing para cargar
    const payload: PortalOrderPayload = {
      cotizacion: {
        origen: port,
        destino: destination,
        peso: parseFloat(weight),
        configuracion: configSCT,
        precio: precioEstimado,
        puerto: port,
        terminal: terminal
      },
      cartaPorte: {
        remitente: { razonSocial: remitenteRazonSocial, rfc: remitenteRFC, cp: remitenteCP, direccion: remitenteDireccion },
        destinatario: { razonSocial: destinatarioRazonSocial, rfc: destinatarioRFC, cp: destinatarioCP, direccion: destinatarioDireccion },
        mercancia: { descripcion: mercanciaDescripcion, valor: mercanciaValor }
      },
      pago: {
        metodo,
        referencia,
        montoPagado: precioEstimado
      },
      clienteId: email || undefined
    };

    const res = await createViajeFromPortal(payload);
    if (res.success) {
      setFinalViajeId(res.viajeId || 'PENDIENTE');
      setPhase('success');
    } else {
      alert("Error procesando viaje: " + res.error);
      setPhase('checkout');
    }
  };

  const resetAll = () => {
    setPhase('input');
    setStep(1);
    setPort(''); setContainer(''); setWeight(''); setConfigSCT(''); setDestination('');
    setRemitenteRazonSocial(''); setDestinatarioRazonSocial('');
  };

  return (
    <section className="pb-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden transition-all duration-300">
          
          {/* Phase 1: Operational Config */}
          {phase === 'input' && (
            <div className="pb-28 md:pb-0 animate-in fade-in">
              <div className="px-6 pt-6 md:px-12 md:pt-10">
                <div className="flex items-center gap-2 mb-6">
                  {([1, 2, 3] as Step[]).map((s) => (
                    <React.Fragment key={s}>
                      <button
                        type="button"
                        onClick={() => { if (s < step) setStep(s); }}
                        className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold shrink-0 transition-all ${
                          s === step ? 'bg-[#7C3AED] text-white shadow-md shadow-purple-200' : s < step ? 'bg-[#14B8A6] text-white cursor-pointer' : 'bg-slate-100 text-slate-400 cursor-default'
                        }`}
                      >{s}</button>
                      {s < 3 && <div className={`h-0.5 flex-1 rounded-full transition-all ${s < step ? 'bg-[#14B8A6]' : 'bg-slate-200'}`} />}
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
                  {/* PASO 1 */}
                  {step === 1 && (
                    <>
                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-4">
                          <Anchor className="w-5 h-5 text-[#7C3AED]" /> Puerto de Origen
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                          {(['Lázaro Cárdenas', 'Manzanillo'] as Port[]).map((p) => (
                            <button key={p} type="button" onClick={() => setPort(p)}
                              className={`py-4 px-4 rounded-xl border-2 text-sm transition-all font-semibold ${
                                port === p ? 'border-[#7C3AED] bg-[#7C3AED]/5 text-[#7C3AED]' : 'border-slate-200 hover:border-[#7C3AED]/30 text-slate-600 bg-white'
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
                        <select value={terminal} onChange={(e) => setTerminal(e.target.value)} disabled={!port}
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
                            <button key={type} type="button" onClick={() => setContainer(type)}
                              className={`py-4 rounded-xl border-2 text-sm transition-all font-bold ${
                                container === type ? 'border-[#7C3AED] bg-[#7C3AED] text-white' : 'border-slate-200 hover:bg-slate-50 text-slate-600 bg-white'
                              }`}
                            >
                              {type}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {/* PASO 2 */}
                  {step === 2 && (
                    <>
                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <Weight className="w-5 h-5 text-[#7C3AED]" /> Peso Neto (Ton)
                        </label>
                        <input type="number" min="1" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)}
                          className="w-full px-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none text-lg" placeholder="Ej. 24.5" autoFocus
                        />
                      </div>
                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <MapPin className="w-5 h-5 text-[#7C3AED]" /> Ciudad o CP Destino
                        </label>
                        <input type="text" value={destination} onChange={(e) => setDestination(e.target.value)}
                          className="w-full px-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none text-lg" placeholder="Ej. Querétaro"
                        />
                      </div>
                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                          <Truck className="w-5 h-5 text-[#7C3AED]" /> Configuración de Equipo
                        </label>
                        <div className="grid grid-cols-2 gap-4">
                          <button type="button" onClick={() => setConfigSCT('sencillo')} className={`py-5 px-4 rounded-xl border-2 text-left transition-all ${configSCT === 'sencillo' ? 'border-[#14B8A6] bg-[#14B8A6]/5' : 'border-slate-200 hover:border-[#14B8A6]/30 bg-white'}`}>
                            <span className="text-2xl block mb-1">🚚</span><span className={`font-bold text-base block ${configSCT === 'sencillo' ? 'text-[#14B8A6]' : 'text-slate-800'}`}>SENCILLO</span><span className="text-xs text-slate-500">Hasta 22 Ton</span>
                          </button>
                          <button type="button" onClick={() => setConfigSCT('full')} className={`py-5 px-4 rounded-xl border-2 text-left transition-all ${configSCT === 'full' ? 'border-[#7C3AED] bg-[#7C3AED]/5' : 'border-slate-200 hover:border-[#7C3AED]/30 bg-white'}`}>
                            <span className="text-2xl block mb-1">🚛</span><span className={`font-bold text-base block ${configSCT === 'full' ? 'text-[#7C3AED]' : 'text-slate-800'}`}>FULL</span><span className="text-xs text-slate-500">Más de 22 Ton</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {/* PASO 3 */}
                  {step === 3 && (
                    <>
                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3"><AlertTriangle className="w-4 h-4 text-[#7C3AED]" /> Tipo de Carga</label>
                        <select value={tipoCarga} onChange={(e) => setTipoCarga(e.target.value)} className="w-full px-4 py-3.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none bg-white text-sm">
                          <option value="general">General (Sin recargo)</option>
                          <option value="peligrosa">Peligrosa / HAZMAT (+25%)</option>
                          <option value="refrigerada">Refrigerada (+18%)</option>
                          <option value="sobredimensionada">Sobredimensionada (+30%)</option>
                        </select>
                      </div>
                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3"><Shield className="w-4 h-4 text-[#7C3AED]" /> Seguro de Carga</label>
                        <select value={seguro} onChange={(e) => setSeguro(e.target.value)} className="w-full px-4 py-3.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none bg-white text-sm">
                          <option value="basico">Básico (Incluido)</option>
                          <option value="premium">Premium (+$3,500)</option>
                          <option value="cobertura_total">Cobertura Total (+$6,800)</option>
                        </select>
                      </div>
                      <div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3"><Wrench className="w-4 h-4 text-[#7C3AED]" /> Maniobras</label>
                        <select value={maniobras} onChange={(e) => setManiobras(e.target.value)} className="w-full px-4 py-3.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none bg-white text-sm">
                          <option value="incluida">Maniobra terminal (Incluida)</option>
                          <option value="carga_descarga">Carga + Descarga (+$4,500)</option>
                          <option value="crossdock">Cross-dock (+$7,500)</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>

                {/* CTA */}
                <div className="fixed bottom-0 left-0 right-0 z-20 p-4 bg-white border-t border-slate-200 shadow-lg md:relative md:bottom-auto md:left-auto md:right-auto md:bg-transparent md:border-0 md:shadow-none md:p-0 md:px-12 md:pt-8 md:pb-10 md:flex md:justify-between md:items-center">
                  {step > 1 && <button type="button" onClick={() => setStep((s) => (s - 1) as Step)} className="hidden md:flex items-center gap-1 text-slate-500 hover:text-slate-700 font-semibold text-sm transition-colors">← Paso anterior</button>}
                  <div className={`flex gap-3 ${step > 1 ? '' : 'md:ml-auto'}`}>
                    {step > 1 && <button type="button" onClick={() => setStep((s) => (s - 1) as Step)} className="md:hidden flex-1 py-4 rounded-2xl border border-slate-200 text-slate-700 font-bold text-base transition-all">← Atrás</button>}
                    {step < 3 ? (
                      <button type="button" onClick={handleNextStep} disabled={step === 1 ? !canAdvanceStep1 : !canAdvanceStep2} className="flex-1 md:flex-none bg-[#7C3AED] hover:bg-[#6D28D9] disabled:bg-[#7C3AED]/40 text-white font-bold py-4 px-8 rounded-2xl transition-all text-base flex items-center justify-center gap-2">Siguiente <ArrowRight className="w-5 h-5" /></button>
                    ) : (
                      <button type="submit" className="flex-1 md:flex-none bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold py-4 px-8 rounded-2xl transition-all text-base flex items-center justify-center gap-2">Evaluar Viabilidad <ArrowRight className="w-5 h-5" /></button>
                    )}
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Analyzing State */}
          {phase === 'analyzing' && (
            <div className="p-20 flex flex-col items-center justify-center text-center animate-in fade-in">
              <Loader2 className="w-12 h-12 text-[#7C3AED] animate-spin mb-6" />
              <h3 className="font-montserrat font-bold text-2xl text-slate-900">Procesando...</h3>
              <p className="text-slate-500 mt-2">Conectando con servidores seguros.</p>
            </div>
          )}

          {/* Phase 2: Results -> To Carta Porte */}
          {phase === 'results' && (
            <div className="animate-in fade-in zoom-in-95 duration-500">
              <div className="bg-slate-900 text-white p-8 md:p-12 border-b border-slate-800">
                <div className="flex flex-col md:flex-row items-center gap-6 mb-8">
                  <div className="bg-slate-800 p-4 rounded-full"><Truck className="w-10 h-10 text-[#14B8A6]" /></div>
                  <div className="text-center md:text-left">
                    <h3 className="text-slate-400 font-medium mb-1">Configuración SCT Recomendada</h3>
                    <div className="flex items-center gap-3 justify-center md:justify-start">
                      <span className={`inline-block px-4 py-1.5 rounded-full text-sm font-bold ${isHeavyWeight ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' : 'bg-teal-500/20 text-teal-300 border border-teal-500/30'}`}>
                        {isHeavyWeight ? '🚛 FULL' : '🚚 SENCILLO'}
                      </span>
                      <p className="font-montserrat font-bold text-xl md:text-2xl text-[#14B8A6]">
                        {isHeavyWeight ? 'Tractocamión Doble Articulado' : 'Tractocamión Sencillo'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
                    <p className="text-slate-400 text-xs uppercase tracking-wider mb-1">Ruta</p>
                    <p className="font-semibold text-white">{port} → {destination}</p>
                    <p className="text-slate-400 text-sm mt-1">{distanciaKm} km</p>
                  </div>
                  <div className="bg-[#14B8A6]/10 rounded-xl p-5 border border-[#14B8A6]/30">
                    <p className="text-[#14B8A6] text-xs uppercase tracking-wider font-bold mb-1">Flete Estimado</p>
                    <p className="font-montserrat font-bold text-2xl text-white">{formatMXN(precioEstimado)}</p>
                  </div>
                  <div className="bg-[#7C3AED]/20 rounded-xl p-5 border border-[#7C3AED]/30">
                    <p className="text-[#7C3AED] text-xs uppercase tracking-wider font-bold mb-1">Carga</p>
                    <p className="font-montserrat font-bold text-xl text-white">{weight} Ton</p>
                    <p className="text-slate-400 text-xs mt-1">{container}</p>
                  </div>
                </div>
                
                <div className="bg-slate-800/30 rounded-xl p-5 border border-slate-700 text-sm">
                  <div className="flex justify-between font-bold border-b border-slate-700 pb-2 mb-2">
                    <span className="text-[#14B8A6]">TOTAL A PAGAR</span>
                    <span className="text-[#14B8A6] text-lg">{formatMXN(precioEstimado)}</span>
                  </div>
                  <p className="text-xs text-slate-400 text-right">* Incluye casetas, maniobras y seguro según selección.</p>
                </div>
              </div>

              <div className="p-8 md:p-12 text-center bg-slate-50">
                <h3 className="font-montserrat font-bold text-2xl text-slate-900 mb-4">Genera tu Orden de Inmediato</h3>
                <p className="text-slate-600 max-w-2xl mx-auto mb-8">Ingresa tus datos fiscales de la Carta Porte y realiza el pago seguro para reservar la unidad. Se enviará directamente a operaciones.</p>
                <div className="flex gap-4 justify-center">
                  <button onClick={() => setPhase('input')} className="bg-white border border-slate-200 text-slate-700 font-bold py-3 px-8 rounded-2xl hover:bg-slate-100 transition-all">Recalcular</button>
                  <button onClick={handleGoToCartaPorte} className="bg-[#7C3AED] text-white font-bold py-3 px-8 rounded-2xl hover:bg-[#6D28D9] transition-all flex items-center gap-2">Continuar a Carta Porte <ArrowRight className="w-5 h-5"/></button>
                </div>
              </div>
            </div>
          )}

          {/* Phase 3: Carta Porte Form */}
          {phase === 'carta_porte' && (
            <div className="p-6 md:p-12 animate-in slide-in-from-right-8 duration-500 bg-slate-50">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-12 h-12 rounded-2xl bg-purple-100 flex items-center justify-center text-purple-600">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-montserrat font-bold text-2xl text-slate-900">Datos Fiscales - Carta Porte</h3>
                  <p className="text-slate-500 text-sm">Información obligatoria según Complemento 3.0 SAT.</p>
                </div>
              </div>

              <form onSubmit={handleGoToCheckout} className="space-y-8">
                {/* Remitente */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <h4 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><Building2 className="w-4 h-4 text-slate-400"/> Remitente (Exportador)</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">Razón Social</label>
                      <input required type="text" value={remitenteRazonSocial} onChange={e=>setRemitenteRazonSocial(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">RFC</label>
                      <input required type="text" value={remitenteRFC} onChange={e=>setRemitenteRFC(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none uppercase" maxLength={13} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">Código Postal</label>
                      <input required type="text" value={remitenteCP} onChange={e=>setRemitenteCP(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" maxLength={5} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">Calle y Número</label>
                      <input required type="text" value={remitenteDireccion} onChange={e=>setRemitenteDireccion(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" />
                    </div>
                  </div>
                </div>

                {/* Destinatario */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <h4 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><MapPin className="w-4 h-4 text-teal-500"/> Destinatario (Importador)</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">Razón Social</label>
                      <input required type="text" value={destinatarioRazonSocial} onChange={e=>setDestinatarioRazonSocial(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">RFC</label>
                      <input required type="text" value={destinatarioRFC} onChange={e=>setDestinatarioRFC(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none uppercase" maxLength={13} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">Código Postal</label>
                      <input required type="text" value={destinatarioCP} onChange={e=>setDestinatarioCP(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" maxLength={5} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">Calle y Número</label>
                      <input required type="text" value={destinatarioDireccion} onChange={e=>setDestinatarioDireccion(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" />
                    </div>
                  </div>
                </div>

                {/* Mercancía & Contacto */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <h4 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><Package className="w-4 h-4 text-amber-500"/> Mercancía y Contacto</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="text-xs font-semibold text-slate-500 uppercase">Descripción de la Mercancía</label>
                      <input required type="text" value={mercanciaDescripcion} onChange={e=>setMercanciaDescripcion(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" placeholder="Ej. Refacciones Automotrices" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">Valor Asegurado (MXN)</label>
                      <input required type="number" value={mercanciaValor} onChange={e=>setMercanciaValor(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">Correo de Confirmación</label>
                      <input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full mt-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" />
                    </div>
                  </div>
                </div>

                <div className="flex gap-4 justify-end pt-4">
                  <button type="button" onClick={() => setPhase('results')} className="text-slate-500 font-semibold px-6 hover:text-slate-700">Cancelar</button>
                  <button type="submit" className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold py-3 px-8 rounded-xl transition-all flex items-center gap-2">Ir a Pago Seguro <Lock className="w-4 h-4"/></button>
                </div>
              </form>
            </div>
          )}

          {/* Phase 4: Checkout */}
          {phase === 'checkout' && (
            <div className="p-6 md:p-12 animate-in fade-in bg-slate-50">
              <CheckoutPayment 
                amount={precioEstimado} 
                onSuccess={handlePaymentSuccess} 
                onCancel={() => setPhase('carta_porte')} 
              />
            </div>
          )}

          {/* Success State */}
          {phase === 'success' && (
            <div className="p-16 md:p-24 flex flex-col items-center justify-center text-center animate-in zoom-in duration-500 bg-white">
              <CheckCircle2 className="w-20 h-20 text-emerald-500 mb-6" />
              <h3 className="font-montserrat font-bold text-3xl text-slate-900 mb-2">¡Pago Exitoso!</h3>
              <p className="text-slate-500 mb-8 max-w-md">Se ha generado tu número de orden y la documentación fiscal está lista. Un operador en C4 te asignará unidad en los próximos 15 minutos.</p>
              
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 mb-8 w-full max-w-md">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">ID de Viaje</p>
                <p className="font-mono font-bold text-2xl text-slate-800">{finalViajeId}</p>
              </div>

              <button onClick={resetAll} className="text-purple-600 font-semibold py-3 px-8 hover:bg-purple-50 rounded-full transition-all">Nueva Cotización</button>
            </div>
          )}

        </div>
      </div>
    </section>
  );
}
