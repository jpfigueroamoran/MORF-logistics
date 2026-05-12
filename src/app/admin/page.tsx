"use client";

import React, { useState, useEffect } from 'react';
import { app, db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, getDocs, setDoc, doc, query, orderBy } from 'firebase/firestore';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { Truck, Map, FileText, CheckCircle2, UserPlus, Users, Search, Copy } from 'lucide-react';
import Link from 'next/link';

// Hack para poder crear usuarios sin desloguear al Admin actual
const secondaryApp = initializeApp(app.options, "Secondary");
const secondaryAuth = getAuth(secondaryApp);

interface Cliente {
  id: string;
  empresa: string;
  email: string;
}

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<'despachar' | 'clientes'>('despachar');
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Formulario Viaje
  const [clienteId, setClienteId] = useState('');
  const [origen, setOrigen] = useState('Lázaro Cárdenas - APM Terminals');
  const [destino, setDestino] = useState('');
  const [estatus, setEstatus] = useState('En Puerto');
  const [cartaPorteUrl, setCartaPorteUrl] = useState('');
  const [cuentaEspejoUrl, setCuentaEspejoUrl] = useState('');
  const [fechaEstimada, setFechaEstimada] = useState('');
  const [contenedor, setContenedor] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successViaje, setSuccessViaje] = useState(false);

  // Formulario Nuevo Cliente
  const [nuevoEmail, setNuevoEmail] = useState('');
  const [nuevoPassword, setNuevoPassword] = useState('');
  const [nuevaEmpresa, setNuevaEmpresa] = useState('');
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const [successCliente, setSuccessCliente] = useState(false);

  useEffect(() => {
    fetchClientes();
  }, []);

  const fetchClientes = async () => {
    try {
      const q = query(collection(db, 'clientes'), orderBy('empresa', 'asc'));
      const querySnapshot = await getDocs(q);
      const clientesData: Cliente[] = [];
      querySnapshot.forEach((doc) => {
        clientesData.push({ id: doc.id, ...doc.data() } as Cliente);
      });
      setClientes(clientesData);
      if (clientesData.length > 0 && !clienteId) {
        setClienteId(clientesData[0].id); // Auto-select primer cliente
      }
    } catch (error) {
      console.error("Error obteniendo clientes:", error);
    }
  };

  const handleCrearCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingClient(true);
    setSuccessCliente(false);
    try {
      // 1. Crear en Firebase Auth usando la app secundaria (no cierra tu sesión)
      const userCred = await createUserWithEmailAndPassword(secondaryAuth, nuevoEmail, nuevoPassword);
      // Cerramos sesión de inmediato en la app secundaria por limpieza
      await signOut(secondaryAuth);
      
      // 2. Guardar en la colección 'clientes' para tener el directorio
      await setDoc(doc(db, 'clientes', userCred.user.uid), {
        email: nuevoEmail,
        empresa: nuevaEmpresa,
        createdAt: serverTimestamp()
      });

      setSuccessCliente(true);
      setNuevoEmail('');
      setNuevoPassword('');
      setNuevaEmpresa('');
      fetchClientes(); // Recargar lista
    } catch (error: any) {
      console.error("Error al crear cliente:", error);
      alert("Error: " + error.message);
    } finally {
      setIsCreatingClient(false);
    }
  };

  const handleSubmitViaje = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteId) return alert("Selecciona un cliente de la lista.");
    
    setIsSubmitting(true);
    setSuccessViaje(false);

    try {
      await addDoc(collection(db, 'viajes'), {
        clienteId,
        origen,
        destino,
        estatus,
        cartaPorteUrl,
        cuentaEspejoUrl,
        fechaEstimada,
        contenedor,
        createdAt: serverTimestamp()
      });
      setSuccessViaje(true);
      setDestino('');
      setCartaPorteUrl('');
      setCuentaEspejoUrl('');
      setContenedor('');
    } catch (error) {
      console.error("Error agregando viaje:", error);
      alert("Error al guardar en Firebase.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredClientes = clientes.filter(c => 
    c.empresa.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-12 font-inter pb-24">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div>
            <h1 className="font-montserrat font-extrabold text-3xl text-slate-900 mb-2">Monitorista C4</h1>
            <p className="text-slate-600">Alta de clientes y despacho de unidades a la Torre de Control.</p>
          </div>
          <Link href="/dashboard" className="bg-white border border-slate-200 text-slate-700 px-5 py-2.5 rounded-full font-semibold hover:bg-slate-100 transition-colors shadow-sm text-sm shrink-0">
            Ver Dashboard Cliente
          </Link>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-8 bg-slate-200/50 p-1 rounded-2xl w-full max-w-sm">
          <button 
            onClick={() => setActiveTab('despachar')}
            className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm transition-all ${activeTab === 'despachar' ? 'bg-white text-[#7C3AED] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Despachar Viaje
          </button>
          <button 
            onClick={() => setActiveTab('clientes')}
            className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm transition-all ${activeTab === 'clientes' ? 'bg-white text-[#7C3AED] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Alta & Directorio
          </button>
        </div>

        {/* TAB 1: DESPACHAR VIAJE */}
        {activeTab === 'despachar' && (
          <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-8 md:p-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h2 className="font-montserrat font-bold text-xl text-slate-800 mb-6 flex items-center gap-2">
              <Truck className="w-6 h-6 text-[#7C3AED]" /> Despacho de Unidad
            </h2>

            {successViaje && (
              <div className="mb-8 p-5 bg-[#14B8A6]/10 border border-[#14B8A6]/30 rounded-2xl flex items-start gap-4">
                <CheckCircle2 className="w-6 h-6 text-[#14B8A6] mt-0.5" />
                <div>
                  <h3 className="font-bold text-[#0f766e]">Unidad despachada</h3>
                  <p className="text-[#0f766e]/80 text-sm mt-1">El viaje ya está en la Torre de Control del cliente.</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmitViaje} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                <div className="space-y-2 md:col-span-2 bg-slate-50 p-5 rounded-2xl border border-slate-100">
                  <label className="text-sm font-bold text-slate-700 uppercase tracking-wide">Seleccionar Cliente Destino *</label>
                  {clientes.length === 0 ? (
                    <div className="p-3 text-sm text-amber-600 bg-amber-50 rounded-xl">No hay clientes registrados. Ve a la pestaña "Alta & Directorio".</div>
                  ) : (
                    <select required value={clienteId} onChange={e => setClienteId(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none font-medium text-slate-700">
                      <option value="" disabled>-- Selecciona un cliente --</option>
                      {clientes.map(c => (
                        <option key={c.id} value={c.id}>{c.empresa} ({c.email})</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Terminal de Origen *</label>
                  <select required value={origen} onChange={e => setOrigen(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] outline-none bg-white">
                    <option value="Lázaro Cárdenas - APM Terminals">Lázaro Cárdenas - APM</option>
                    <option value="Lázaro Cárdenas - Hutchison Ports LCT">Lázaro Cárdenas - LCT</option>
                    <option value="Manzanillo - Contecon">Manzanillo - Contecon</option>
                    <option value="Manzanillo - SSA Mexico">Manzanillo - SSA Mexico</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Ciudad o Parque de Destino *</label>
                  <input required type="text" value={destino} onChange={e => setDestino(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#7C3AED]" placeholder="Ej. Parque Industrial Qro." />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Contenedor / Equipo *</label>
                  <input required type="text" value={contenedor} onChange={e => setContenedor(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#7C3AED] uppercase" placeholder="MSKU 1234567 (40 HQ)" />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Estatus Operativo *</label>
                  <select required value={estatus} onChange={e => setEstatus(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#7C3AED] bg-white font-medium">
                    <option value="En Puerto">🟠 En Puerto (Cargando)</option>
                    <option value="En Tránsito">🟢 En Tránsito (Carretera)</option>
                    <option value="Entregado">⚪ Entregado (Maniobra Final)</option>
                  </select>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <label className="text-sm font-semibold text-slate-700">Fecha Estimada de Arribo (ETA) *</label>
                  <input required type="text" value={fechaEstimada} onChange={e => setFechaEstimada(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#7C3AED]" placeholder="Ej. Jueves 18 de Mayo, 16:00 hrs" />
                </div>
                
                <div className="space-y-4 md:col-span-2 border-t border-slate-100 pt-6 mt-2">
                  <h3 className="font-montserrat font-bold text-lg text-slate-800">Carga de Documentos y Rastreo</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-slate-700 flex items-center gap-2"><Map className="w-4 h-4 text-[#14B8A6]" /> Link de Cuenta Espejo (Satelital)</label>
                      <input type="url" value={cuentaEspejoUrl} onChange={e => setCuentaEspejoUrl(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#14B8A6]" placeholder="URL de la plataforma GPS" />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-slate-700 flex items-center gap-2"><FileText className="w-4 h-4 text-[#7C3AED]" /> Link Carta Porte (Drive/PDF)</label>
                      <input type="url" value={cartaPorteUrl} onChange={e => setCartaPorteUrl(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#7C3AED]" placeholder="Link al documento PDF" />
                    </div>
                  </div>
                </div>

              </div>

              <div className="pt-8 flex justify-end">
                <button disabled={isSubmitting || clientes.length === 0} type="submit" className="bg-slate-900 hover:bg-black disabled:bg-slate-400 text-white font-bold py-4 px-10 rounded-full shadow-lg transition-all flex items-center justify-center gap-3 w-full md:w-auto">
                  {isSubmitting ? 'Registrando...' : 'Despachar Viaje'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: CLIENTES */}
        {activeTab === 'clientes' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            
            {/* Formulario Crear Cliente */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-8">
              <h2 className="font-montserrat font-bold text-xl text-slate-800 mb-6 flex items-center gap-2">
                <UserPlus className="w-6 h-6 text-[#14B8A6]" /> Dar de alta un Importador
              </h2>
              
              {successCliente && (
                <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-sm font-medium">
                  Cliente registrado exitosamente. Ya puede iniciar sesión.
                </div>
              )}

              <form onSubmit={handleCrearCliente} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Empresa</label>
                  <input required type="text" value={nuevaEmpresa} onChange={e => setNuevaEmpresa(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#14B8A6]" placeholder="Ej. Walmart México" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Correo Electrónico</label>
                  <input required type="email" value={nuevoEmail} onChange={e => setNuevoEmail(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#14B8A6]" placeholder="logistica@empresa.com" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Contraseña Temp</label>
                  <input required type="text" minLength={6} value={nuevoPassword} onChange={e => setNuevoPassword(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#14B8A6]" placeholder="Min. 6 caracteres" />
                </div>
                <div className="md:col-span-3 pt-2">
                  <button disabled={isCreatingClient} type="submit" className="w-full bg-[#14B8A6] hover:bg-[#0f766e] disabled:bg-slate-300 text-white font-bold py-3 px-6 rounded-xl transition-colors">
                    {isCreatingClient ? 'Creando...' : 'Crear Cuenta B2B'}
                  </button>
                </div>
              </form>
            </div>

            {/* Directorio de Clientes */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-8">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                <h2 className="font-montserrat font-bold text-xl text-slate-800 flex items-center gap-2">
                  <Users className="w-6 h-6 text-slate-400" /> Directorio de Clientes
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input 
                    type="text" 
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Buscar empresa..." 
                    className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                      <th className="pb-3 font-semibold">Empresa</th>
                      <th className="pb-3 font-semibold">Correo</th>
                      <th className="pb-3 font-semibold text-right">UID (Sistema)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClientes.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-slate-400">No hay clientes registrados o no coinciden con la búsqueda.</td>
                      </tr>
                    ) : (
                      filteredClientes.map(c => (
                        <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                          <td className="py-4 font-bold text-slate-800">{c.empresa}</td>
                          <td className="py-4 text-slate-600 text-sm">{c.email}</td>
                          <td className="py-4 text-right">
                            <span className="inline-flex items-center gap-2 bg-slate-100 text-slate-500 px-3 py-1 rounded-md text-xs font-mono">
                              {c.id.substring(0, 8)}...
                              <button onClick={() => navigator.clipboard.writeText(c.id)} className="hover:text-slate-800 transition-colors" title="Copiar UID completo">
                                <Copy className="w-3 h-3" />
                              </button>
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
