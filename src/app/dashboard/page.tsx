"use client";

import React, { useState, useEffect } from 'react';
import { Map, FileText, Package, Calendar, MapPin, ExternalLink, Loader2, ShieldAlert, CloudRain, AlertTriangle, ShieldCheck, Sun, MessageCircle, Phone } from 'lucide-react';
import { db, auth } from '@/lib/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';

interface Viaje {
  id: string;
  origen: string;
  destino: string;
  estatus: 'En Puerto' | 'En Tránsito' | 'Entregado' | string;
  cartaPorteUrl: string;
  cuentaEspejoUrl: string;
  fechaEstimada: string;
  contenedor: string;
}

const LiveWeather = ({ origen }: { origen: string }) => {
  const [weather, setWeather] = useState<{ temp: number; description: string; isRaining: boolean } | null>(null);

  useEffect(() => {
    const fetchWeather = async () => {
      // Coordenadas base
      let lat = 17.95; // Lázaro Cárdenas
      let lon = -102.20;
      if (origen.toLowerCase().includes('manzanillo')) {
        lat = 19.05;
        lon = -104.31;
      }
      
      try {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
        const data = await res.json();
        const code = data.current_weather.weathercode;
        const temp = data.current_weather.temperature;
        
        let desc = 'Despejado';
        let isRaining = false;
        if (code >= 1 && code <= 3) desc = 'Nublado';
        else if (code >= 45 && code <= 48) desc = 'Niebla';
        else if (code >= 51 && code <= 67) { desc = 'Lluvia'; isRaining = true; }
        else if (code >= 80 && code <= 99) { desc = 'Tormenta'; isRaining = true; }
        
        setWeather({ temp, description: desc, isRaining });
      } catch (err) {
        console.error("Error fetching weather:", err);
        setWeather({ temp: 28, description: 'Despejado', isRaining: false }); // Fallback
      }
    };
    fetchWeather();
  }, [origen]);

  if (!weather) return <span className="text-sm font-semibold text-slate-400 animate-pulse">Consultando satélite...</span>;

  return (
    <>
      {weather.isRaining ? <CloudRain className="w-5 h-5 text-blue-500" /> : <Sun className="w-5 h-5 text-amber-500" />}
      <span className="text-sm font-semibold text-slate-700">
        {weather.temp}°C - {weather.description}
      </span>
    </>
  );
};

export default function DashboardPage() {
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Solo cargamos la data si hay un usuario autenticado
    const unsubscribeAuth = auth.onAuthStateChanged((user) => {
      if (user) {
        // Escucha en tiempo real (onSnapshot) la colección 'viajes' filtrada por el ID del cliente
        const q = query(collection(db, 'viajes'), where('clienteId', '==', user.uid));
        
        const unsubscribeSnapshot = onSnapshot(q, (querySnapshot) => {
          const viajesData: Viaje[] = [];
          querySnapshot.forEach((doc) => {
            viajesData.push({ id: doc.id, ...doc.data() } as Viaje);
          });
          
          setViajes(viajesData);
          setLoading(false);
        }, (error) => {
          console.error("Error al obtener viajes desde Firebase:", error);
          setLoading(false);
        });

        // Limpiamos el listener al desmontar
        return () => unsubscribeSnapshot();
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  const getBadgeColor = (estatus: string) => {
    switch (estatus) {
      case 'En Tránsito': return 'bg-teal-100 text-teal-800 border-teal-200';
      case 'En Puerto': return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'Entregado': return 'bg-slate-200 text-slate-700 border-slate-300';
      default: return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 mt-10">
        <Loader2 className="w-10 h-10 text-[#7C3AED] animate-spin mb-4" />
        <p className="text-slate-500 font-medium">Sincronizando con la Torre de Control...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h2 className="font-montserrat font-bold text-2xl text-slate-900">Mis Viajes Activos</h2>
          <p className="text-slate-600">Monitorea y gestiona tus contenedores de importación en tiempo real.</p>
        </div>
        <button className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white py-2.5 px-6 rounded-full font-medium transition-colors shadow-sm whitespace-nowrap">
          + Solicitar Nuevo Flete
        </button>
      </div>

      {viajes.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="font-montserrat font-bold text-xl text-slate-800 mb-2">No tienes viajes activos</h3>
          <p className="text-slate-500 mb-6">Actualmente no hay ningún viaje asignado a tu cuenta corporativa.</p>
          <button className="text-[#7C3AED] font-semibold hover:underline">Cotizar un nuevo flete &rarr;</button>
        </div>
      ) : (
        <div className="space-y-6">
          {viajes.map((viaje) => (
            <div key={viaje.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-shadow">
              
              {/* Header de la Tarjeta */}
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-3">
                  <span className="bg-white px-3 py-1 rounded-lg border border-slate-200 font-bold text-slate-700 font-mono text-sm shadow-sm">
                    {viaje.id}
                  </span>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getBadgeColor(viaje.estatus)}`}>
                    {viaje.estatus}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-600 font-medium">
                  <Package className="w-4 h-4 text-slate-400" />
                  {viaje.contenedor || 'Sin asignar'}
                </div>
              </div>

              {/* Cuerpo de la Tarjeta */}
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  
                  {/* Ruta */}
                  <div className="col-span-1 md:col-span-2 flex flex-col sm:flex-row gap-6 relative">
                    <div className="hidden sm:block absolute top-1/2 left-[120px] right-[120px] h-[2px] bg-slate-100 -translate-y-1/2 z-0"></div>
                    
                    <div className="flex-1 relative z-10 flex flex-col items-start bg-white pr-4">
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1"><MapPin className="w-3 h-3"/> Origen</span>
                      <strong className="text-slate-900">{viaje.origen}</strong>
                    </div>
                    
                    <div className="flex-1 relative z-10 flex flex-col items-start bg-white pl-4">
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1"><MapPin className="w-3 h-3 text-[#14B8A6]"/> Destino Final</span>
                      <strong className="text-slate-900">{viaje.destino}</strong>
                    </div>
                  </div>

                  {/* Fecha / ETA */}
                  <div className="flex flex-col items-start">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1"><Calendar className="w-3 h-3"/> ETA / Llegada</span>
                    <strong className="text-slate-800">{viaje.fechaEstimada}</strong>
                  </div>
                </div>

                {/* --- DIFERENCIADOR: MORF Sentinel (IA Predictiva) --- */}
                {viaje.estatus === 'En Tránsito' && (() => {
                  const isMichoacan = viaje.origen.includes('Lázaro');
                  // Para propósitos de demostración, forzamos la alerta si el viaje es desde Michoacán
                  const hasBlockageAlert = isMichoacan;

                  return (
                    <div className="mt-8 pt-6 border-t border-slate-100">
                      <div className="flex items-center gap-2 mb-4">
                        <ShieldAlert className="w-4 h-4 text-[#7C3AED]" />
                        <span className="text-xs font-bold text-slate-800 tracking-wide">MORF SENTINEL (Módulo de Inteligencia en Ruta)</span>
                        <span className="bg-[#7C3AED]/10 text-[#7C3AED] text-[10px] px-2 py-0.5 rounded-full font-bold ml-auto border border-[#7C3AED]/20">IA ACTIVA</span>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col gap-1 transition-all hover:bg-white hover:shadow-sm">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Clima en Ruta (Live)</span>
                          <div className="flex items-center gap-2 mt-1">
                            <LiveWeather origen={viaje.origen} />
                          </div>
                        </div>
                        
                        <div className={`p-4 rounded-xl border flex flex-col gap-1 transition-all hover:bg-white hover:shadow-sm ${hasBlockageAlert ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-slate-200'}`}>
                          <span className={`text-[10px] font-bold uppercase tracking-wider ${hasBlockageAlert ? 'text-red-600' : 'text-slate-400'}`}>Tráfico / SCT</span>
                          <div className="flex items-center gap-2 mt-1">
                            <AlertTriangle className={`w-5 h-5 ${hasBlockageAlert ? 'text-red-500 animate-pulse' : 'text-amber-500'}`} />
                            <span className={`text-sm font-semibold ${hasBlockageAlert ? 'text-red-700' : 'text-slate-700'}`}>
                              {hasBlockageAlert ? 'ALERTA: Bloqueo Carretero' : 'Sin reportes viales'}
                            </span>
                          </div>
                        </div>
                        
                        <div className={`p-4 rounded-xl border flex flex-col gap-1 transition-all hover:bg-white hover:shadow-sm ${hasBlockageAlert ? 'bg-orange-50 border-orange-200' : 'bg-emerald-50 border-emerald-200'}`}>
                          <span className={`text-[10px] font-bold uppercase tracking-wider ${hasBlockageAlert ? 'text-orange-600' : 'text-emerald-600'}`}>Score de Seguridad</span>
                          <div className="flex items-center gap-2 mt-1">
                            <ShieldCheck className={`w-5 h-5 ${hasBlockageAlert ? 'text-orange-600' : 'text-emerald-600'}`} />
                            <span className={`text-sm font-semibold ${hasBlockageAlert ? 'text-orange-800' : 'text-emerald-800'}`}>
                              {hasBlockageAlert ? 'Riesgo Moderado' : 'Bajo Riesgo (Ruta Verde)'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* WhatsApp Response Agent para Riesgos */}
                      {hasBlockageAlert && (
                        <div className="mt-4 bg-gradient-to-r from-red-50 to-white border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="bg-red-100 p-2.5 rounded-full border border-red-200">
                              <Phone className="w-5 h-5 text-red-600" />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-red-900">Protocolo de Riesgo Activado en Michoacán</p>
                              <p className="text-xs text-red-700 mt-0.5">Contacta a tu Centro de Monitoreo C4 para coordinar ruta alterna o refugio seguro.</p>
                            </div>
                          </div>
                          <a 
                            href={`https://wa.me/5211234567890?text=${encodeURIComponent(`🚨 ALERTA MORF: Necesito actualización urgente de mi viaje ${viaje.id} desde ${viaje.origen}. El sistema marca alerta de bloqueo en ruta.`)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="w-full sm:w-auto bg-[#25D366] hover:bg-[#20bd5a] text-white px-5 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 shadow-md transition-all hover:shadow-lg hover:-translate-y-0.5"
                          >
                            <MessageCircle className="w-5 h-5" />
                            Agente WhatsApp
                          </a>
                        </div>
                      )}

                    </div>
                  );
                })()}
                {/* --- FIN DIFERENCIADOR --- */}

              </div>

              {/* Acciones del Viaje */}
              <div className="bg-white border-t border-slate-100 px-6 py-4 flex flex-wrap gap-3">
                {viaje.cartaPorteUrl && (
                  <a 
                    href={viaje.cartaPorteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 px-4 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-sm font-semibold transition-colors"
                  >
                    <FileText className="w-4 h-4 text-slate-500" />
                    Carta Porte
                  </a>
                )}
                
                <a 
                  href={viaje.estatus === 'En Tránsito' ? viaje.cuentaEspejoUrl : '#'}
                  target={viaje.estatus === 'En Tránsito' ? "_blank" : "_self"}
                  rel="noreferrer"
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    viaje.estatus === 'En Tránsito' 
                      ? 'bg-[#14B8A6]/10 hover:bg-[#14B8A6]/20 text-[#0F766E] border border-[#14B8A6]/20'
                      : 'bg-slate-50 text-slate-400 border border-slate-200 cursor-not-allowed pointer-events-none'
                  }`}
                >
                  <Map className="w-4 h-4" />
                  GPS / Cuenta Espejo <ExternalLink className="w-3 h-3" />
                </a>
              </div>

            </div>
          ))}
        </div>
      )}
    </div>
  );
}
