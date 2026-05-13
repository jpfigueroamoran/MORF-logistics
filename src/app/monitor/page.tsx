"use client";

import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard, FileText, MapPin,
  Map, AlertCircle, Clock,
  CheckCircle2, Search, Bell, X, Send, User, ChevronRight, Activity, Rocket, Loader2,
  Link as LinkIcon
} from 'lucide-react';
import { startTrip, getAllViajesOperaciones, updateViajeStatus, attachDocumentos, type Viaje } from '@/app/actions/operations';

const ESTATUSES = ['Asignación Pendiente', 'Cargando en Terminal', 'En Tránsito', 'Entregado'];

export default function MonitorDashboard() {
  const [trips, setTrips] = useState<Viaje[]>([]);
  const [isLoadingTrips, setIsLoadingTrips] = useState(true);
  const [selectedTrip, setSelectedTrip] = useState<Viaje | null>(null);
  const [gpsUrl, setGpsUrl] = useState('');
  const [gpsUrlError, setGpsUrlError] = useState<string | null>(null);
  const [isStartingTrip, setIsStartingTrip] = useState(false);
  const [tripStarted, setTripStarted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal form state
  const [newEstatus, setNewEstatus] = useState('');
  const [newEta, setNewEta] = useState('');
  const [newProgreso, setNewProgreso] = useState(0);
  const [newAlerta, setNewAlerta] = useState('');
  const [newCartaPorteUrl, setNewCartaPorteUrl] = useState('');
  const [newGpsDoc, setNewGpsDoc] = useState('');
  const [notaText, setNotaText] = useState('');
  const [localNotas, setLocalNotas] = useState<{ time: string; user: string; text: string }[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const loadTrips = () => {
    getAllViajesOperaciones().then(result => {
      if (result.success && result.data) setTrips(result.data);
      setIsLoadingTrips(false);
    });
  };

  useEffect(() => {
    loadTrips();
    const interval = setInterval(loadTrips, 30000);
    return () => clearInterval(interval);
  }, []);

  const filteredTrips = searchQuery.trim()
    ? trips.filter(t => {
        const q = searchQuery.toLowerCase();
        return (
          t.id.toLowerCase().includes(q) ||
          (t.contenedor ?? '').toLowerCase().includes(q) ||
          (t.empresa ?? '').toLowerCase().includes(q) ||
          t.clienteId.toLowerCase().includes(q) ||
          t.origen.toLowerCase().includes(q) ||
          t.destino.toLowerCase().includes(q)
        );
      })
    : trips;

  const pendientes = filteredTrips.filter(t => t.estatus !== 'En Tránsito' && t.estatus !== 'Entregado');
  const enTransito = filteredTrips.filter(t => t.estatus === 'En Tránsito');
  const entregados = filteredTrips.filter(t => t.estatus === 'Entregado');

  const handleSelectTrip = (trip: Viaje) => {
    setSelectedTrip(trip);
    setNewEstatus(trip.estatus);
    setNewEta(trip.eta ?? '');
    setNewProgreso(trip.progreso ?? 0);
    setNewAlerta(trip.alerta ?? '');
    setNewCartaPorteUrl(trip.cartaPorteUrl ?? '');
    setNewGpsDoc(trip.cuentaEspejoUrl ?? '');
    setLocalNotas([]);
    setNotaText('');
    setSaveError(null);
    setGpsUrl('');
    setGpsUrlError(null);
    setTripStarted(trip.estatus === 'En Tránsito');
  };

  const handleSaveChanges = async () => {
    if (!selectedTrip) return;
    setIsSaving(true);
    setSaveError(null);

    const statusResult = await updateViajeStatus(
      selectedTrip.id, newEstatus, newEta, 'monitor',
      newProgreso, newAlerta.trim() || null
    );
    if (!statusResult.success) {
      setSaveError(statusResult.error ?? 'Error al guardar');
      setIsSaving(false);
      return;
    }

    const gpsChanged = newGpsDoc !== (selectedTrip.cuentaEspejoUrl ?? '');
    const cpChanged = newCartaPorteUrl !== (selectedTrip.cartaPorteUrl ?? '');
    if (gpsChanged || cpChanged) {
      const docsResult = await attachDocumentos(selectedTrip.id, newCartaPorteUrl, newGpsDoc, 'monitor');
      if (!docsResult.success) {
        setSaveError(docsResult.error ?? 'Error al guardar documentos');
        setIsSaving(false);
        return;
      }
    }

    setTrips(prev => prev.map(t =>
      t.id === selectedTrip.id
        ? { ...t, estatus: newEstatus, eta: newEta, progreso: newProgreso, alerta: newAlerta.trim() || null, cartaPorteUrl: newCartaPorteUrl || null, cuentaEspejoUrl: newGpsDoc || null }
        : t
    ));
    setSelectedTrip(prev => prev ? { ...prev, estatus: newEstatus, eta: newEta, progreso: newProgreso, alerta: newAlerta.trim() || null } : null);
    setTripStarted(newEstatus === 'En Tránsito');
    setIsSaving(false);
  };

  const handleAddNota = () => {
    const text = notaText.trim();
    if (!text) return;
    const time = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    setLocalNotas(prev => [{ time, user: 'Monitor C4', text }, ...prev]);
    setNotaText('');
  };

  const handleStartTrip = async () => {
    if (!selectedTrip) return;
    if (!gpsUrl) { setGpsUrlError('Ingresa la URL de la cuenta espejo GPS.'); return; }
    try { new URL(gpsUrl); } catch { setGpsUrlError('URL inválida. Incluye https://'); return; }
    setGpsUrlError(null);
    setIsStartingTrip(true);
    const result = await startTrip(selectedTrip.id, gpsUrl, 'monitor');
    if (result.success) {
      setTripStarted(true);
      setNewEstatus('En Tránsito');
      setNewGpsDoc(gpsUrl);
      setTrips(prev => prev.map(t =>
        t.id === selectedTrip.id ? { ...t, estatus: 'En Tránsito', cuentaEspejoUrl: gpsUrl } : t
      ));
    } else {
      setGpsUrlError(result.error ?? 'Error al iniciar ruta');
    }
    setIsStartingTrip(false);
  };

  const TripCard = ({ trip }: { trip: Viaje }) => (
    <div
      onClick={() => handleSelectTrip(trip)}
      className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-purple-300 transition-all cursor-pointer group"
    >
      <div className="flex justify-between items-start mb-3">
        <span className="text-xs font-bold font-mono text-slate-700 bg-slate-100 px-2 py-1 rounded-md">{trip.id}</span>
        <span className={`text-[10px] font-bold px-2 py-1 rounded-full border ${trip.tipo === 'Full' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-teal-50 text-teal-700 border-teal-200'}`}>
          {trip.tipo === 'Full' ? '🚛 FULL' : '🚚 SENC'}
        </span>
      </div>
      <h3 className="font-bold text-slate-900 text-sm mb-1">{trip.empresa || trip.clienteId}</h3>
      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-3">
        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span className="truncate">{trip.origen} → {trip.destino}</span>
      </div>

      {trip.alerta && (
        <div className="mb-3 flex items-center gap-1.5 bg-amber-50 text-amber-700 text-[10px] font-bold px-2 py-1 rounded-md border border-amber-200">
          <AlertCircle className="w-3 h-3" /> {trip.alerta}
        </div>
      )}

      <div className="pt-3 border-t border-slate-100 flex justify-between items-center mt-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Clock className="w-3.5 h-3.5 text-purple-500" />
          {trip.eta}
        </div>
        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-purple-600 transition-colors" />
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-slate-50 font-sans overflow-hidden">

      {/* SIDEBAR */}
      <aside className="w-20 md:w-64 bg-slate-900 text-slate-300 flex flex-col transition-all duration-300 shrink-0 border-r border-slate-800 shadow-2xl z-20">
        <div className="h-20 flex items-center justify-center md:justify-start md:px-8 border-b border-slate-800">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg">M</div>
          <span className="ml-3 font-montserrat font-bold text-white text-xl hidden md:block tracking-tight">MORF <span className="text-purple-400 font-medium">C4</span></span>
        </div>

        <nav className="flex-1 py-8 px-4 space-y-2">
          <div className="flex items-center justify-center md:justify-start gap-3 px-3 py-3 rounded-xl bg-purple-600/20 text-purple-400 font-semibold">
            <LayoutDashboard className="w-5 h-5" />
            <span className="hidden md:block text-sm">Tablero Activo</span>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center justify-center md:justify-start gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
              <User className="w-5 h-5 text-slate-400" />
            </div>
            <div className="hidden md:block overflow-hidden">
              <p className="text-sm font-bold text-white truncate">Monitor C4</p>
              <p className="text-xs text-slate-500 truncate">Turno Matutino</p>
            </div>
          </div>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">

        <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 z-10">
          <div className="relative w-full max-w-md hidden sm:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar contenedor, viaje o cliente..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
            />
          </div>
          <h2 className="sm:hidden font-bold text-slate-800">Tablero C4</h2>
          <div className="flex items-center gap-4">
            <button className="p-2 text-slate-400 hover:text-purple-600 transition-colors">
              <Bell className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Tablero Kanban */}
        <div className="flex-1 overflow-x-auto overflow-y-hidden p-6">
          <div className="flex gap-6 h-full min-w-[800px]">

            <div className="flex-1 flex flex-col bg-slate-100/50 rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-4 px-2">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span> Asignación Pendiente
                </h3>
                <span className="bg-slate-200 text-slate-600 text-xs font-bold px-2 py-0.5 rounded-full">{pendientes.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
                {isLoadingTrips ? (
                  <div className="animate-pulse space-y-3">
                    {[1, 2].map(i => <div key={i} className="bg-white rounded-xl h-24 border border-slate-200" />)}
                  </div>
                ) : pendientes.map(t => <TripCard key={t.id} trip={t} />)}
              </div>
            </div>

            <div className="flex-1 flex flex-col bg-purple-50/30 rounded-2xl border border-purple-100 p-4">
              <div className="flex items-center justify-between mb-4 px-2">
                <h3 className="font-bold text-purple-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500 animate-pulse"></span> En Tránsito
                </h3>
                <span className="bg-purple-200 text-purple-800 text-xs font-bold px-2 py-0.5 rounded-full">{enTransito.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
                {isLoadingTrips ? (
                  <div className="animate-pulse space-y-3">
                    {[1].map(i => <div key={i} className="bg-white rounded-xl h-24 border border-purple-100" />)}
                  </div>
                ) : enTransito.map(t => <TripCard key={t.id} trip={t} />)}
              </div>
            </div>

            <div className="flex-1 flex flex-col bg-teal-50/30 rounded-2xl border border-teal-100 p-4">
              <div className="flex items-center justify-between mb-4 px-2">
                <h3 className="font-bold text-teal-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-500"></span> Entregados
                </h3>
                <span className="bg-teal-200 text-teal-800 text-xs font-bold px-2 py-0.5 rounded-full">{entregados.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
                {isLoadingTrips ? null : entregados.map(t => <TripCard key={t.id} trip={t} />)}
              </div>
            </div>

          </div>
        </div>

        {/* MODAL OPERATIVO */}
        <div className={`fixed inset-y-0 right-0 w-full max-w-md bg-white shadow-2xl border-l border-slate-200 transform transition-transform duration-300 ease-in-out z-50 flex flex-col ${selectedTrip ? 'translate-x-0' : 'translate-x-full'}`}>
          {selectedTrip && (
            <>
              <div className="h-20 px-6 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
                <div>
                  <h2 className="font-bold text-lg text-slate-900">{selectedTrip.id}</h2>
                  <p className="text-xs text-slate-500 font-medium">{selectedTrip.empresa || selectedTrip.clienteId}</p>
                </div>
                <button
                  onClick={() => setSelectedTrip(null)}
                  className="p-2 bg-white border border-slate-200 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8">

                {/* Estatus Operativo */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <LayoutDashboard className="w-4 h-4" /> Estatus Operativo
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Estatus Actual</label>
                      <select
                        value={newEstatus}
                        onChange={e => setNewEstatus(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all"
                      >
                        {ESTATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">ETA (Llegada Estimada)</label>
                      <div className="relative">
                        <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={newEta}
                          onChange={e => setNewEta(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Progreso de Ruta — <span className="text-purple-600 font-bold">{newProgreso}%</span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={newProgreso}
                        onChange={e => setNewProgreso(Number(e.target.value))}
                        className="w-full accent-purple-600"
                      />
                      <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                        <span>0%</span><span>50%</span><span>100%</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Alerta <span className="text-slate-400 font-normal">(dejar vacío para quitar)</span>
                      </label>
                      <input
                        type="text"
                        value={newAlerta}
                        onChange={e => setNewAlerta(e.target.value)}
                        placeholder="Ej: Retraso en aduana, ETA ajustado..."
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none transition-all"
                      />
                    </div>
                  </div>
                </section>

                {/* Documentación */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Documentación
                  </h3>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-slate-700 mb-1">URL Carta Porte (PDF)</label>
                    <div className="relative">
                      <LinkIcon className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="url"
                        value={newCartaPorteUrl}
                        onChange={e => setNewCartaPorteUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Link Cuenta Espejo (GPS)</label>
                    <div className="relative">
                      <Map className="w-4 h-4 text-teal-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="url"
                        value={newGpsDoc}
                        onChange={e => setNewGpsDoc(e.target.value)}
                        placeholder="https://gps..."
                        className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all"
                      />
                    </div>
                  </div>
                </section>

                {/* Control de Salida */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Rocket className="w-4 h-4 text-teal-500" /> Control de Salida
                  </h3>

                  {tripStarted ? (
                    <div className="flex items-center gap-3 bg-teal-50 border border-teal-200 text-teal-700 px-4 py-3 rounded-xl font-semibold text-sm">
                      <CheckCircle2 className="w-5 h-5" /> Ruta iniciada — unidad en tránsito
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          URL de Rastreo (Cuenta Espejo GPS)
                        </label>
                        <div className="relative">
                          <Map className="w-4 h-4 text-teal-500 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="url"
                            value={gpsUrl}
                            onChange={e => { setGpsUrl(e.target.value); setGpsUrlError(null); }}
                            placeholder="https://beyondgps.com/share/..."
                            className={`w-full pl-9 pr-3 py-2.5 bg-white border rounded-lg text-sm text-slate-900 outline-none transition-all ${
                              gpsUrlError ? 'border-red-300 focus:ring-red-300' : 'border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500'
                            }`}
                          />
                        </div>
                        {gpsUrlError && (
                          <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" /> {gpsUrlError}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={handleStartTrip}
                        disabled={isStartingTrip}
                        className="w-full bg-[#14B8A6] hover:bg-teal-600 disabled:opacity-50 text-white font-bold py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 shadow-md shadow-teal-500/20"
                      >
                        {isStartingTrip ? (
                          <><Loader2 className="w-5 h-5 animate-spin" /> Iniciando Despacho...</>
                        ) : (
                          <><Rocket className="w-5 h-5" /> Iniciar Ruta y Despacho</>
                        )}
                      </button>
                    </div>
                  )}
                </section>

                {/* Bitácora */}
                <section>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Activity className="w-4 h-4" /> Bitácora del Viaje
                  </h3>

                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                    {localNotas.length > 0 && (
                      <div className="space-y-4 mb-4">
                        {localNotas.map((nota, i) => (
                          <div key={i} className="flex gap-3">
                            <div className="w-6 h-6 rounded-full bg-white border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                              <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 font-medium mb-0.5">{nota.user} • {nota.time}</p>
                              <p className="text-sm text-slate-700">{nota.text}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={notaText}
                        onChange={e => setNotaText(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleAddNota()}
                        placeholder="Agregar nota operativa..."
                        className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500"
                      />
                      <button
                        onClick={handleAddNota}
                        className="bg-slate-900 text-white p-2 rounded-lg hover:bg-slate-800 transition-colors"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </section>

              </div>

              {/* Footer */}
              <div className="p-6 border-t border-slate-200 bg-white shrink-0 space-y-2">
                {saveError && (
                  <p className="text-red-500 text-xs flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" /> {saveError}
                  </p>
                )}
                <button
                  onClick={handleSaveChanges}
                  disabled={isSaving}
                  className="w-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl transition-colors shadow-md shadow-purple-500/20 flex items-center justify-center gap-2"
                >
                  {isSaving ? (
                    <><Loader2 className="w-5 h-5 animate-spin" /> Guardando...</>
                  ) : (
                    <><CheckCircle2 className="w-5 h-5" /> Guardar Cambios</>
                  )}
                </button>
              </div>
            </>
          )}
        </div>

        {selectedTrip && (
          <div
            className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setSelectedTrip(null)}
          />
        )}

      </main>

      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
        .custom-scrollbar:hover::-webkit-scrollbar-thumb { background: #94a3b8; }
      `}} />
    </div>
  );
}
