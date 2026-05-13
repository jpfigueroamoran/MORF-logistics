"use client";

import React, { useState } from 'react';
import { Lock, Mail, ArrowRight, ShieldCheck, Truck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { auth } from '@/lib/firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { createSession } from '@/app/actions/session';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await credential.user.getIdToken();
      const sessionResult = await createSession(credential.user.uid, idToken);
      if (sessionResult.success) {
        router.push(sessionResult.redirectTo ?? '/dashboard');
      } else {
        setError(`Error: ${sessionResult.error ?? 'sin detalle'}`);
        setIsLoading(false);
      }
    } catch (err: any) {
      console.error("Login error:", err);
      setError('Credenciales inválidas o cuenta no registrada.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex font-inter text-slate-900 bg-white">
      {/* Lado Izquierdo: Formulario de Login */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center px-8 sm:px-16 md:px-24 xl:px-32 relative">
        
        {/* Decorativo Superior */}
        <div className="absolute top-8 left-8 sm:top-12 sm:left-12 flex items-center gap-2">
          <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <span className="font-montserrat font-extrabold text-2xl text-slate-900 tracking-tight">
              MORF
            </span>
            <span className="font-montserrat font-normal text-xl text-slate-600">
              Logistics
            </span>
          </Link>
        </div>

        <div className="max-w-md w-full mx-auto mt-20 lg:mt-0">
          <div className="mb-10 text-center lg:text-left">
            <h1 className="font-montserrat font-bold text-3xl md:text-4xl mb-3">Torre de Control</h1>
            <p className="text-slate-600">Ingresa con tu correo corporativo para acceder a la visibilidad total de tus fletes terrestres.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            {error && (
              <div className="bg-red-50 text-red-600 text-sm p-4 rounded-xl border border-red-100 font-medium">
                {error}
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 block">Correo Corporativo</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] focus:border-[#7C3AED] outline-none transition-colors bg-slate-50 focus:bg-white"
                  placeholder="ejemplo@empresa.com"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-semibold text-slate-700 block">Contraseña</label>
                <a href="#" className="text-sm text-[#7C3AED] hover:underline font-medium">¿Olvidaste tu contraseña?</a>
              </div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#7C3AED] focus:border-[#7C3AED] outline-none transition-colors bg-slate-50 focus:bg-white"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:bg-[#7C3AED]/70 text-white font-semibold text-lg py-4 px-8 rounded-full transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2"><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"/> Accediendo...</span>
                ) : (
                  <>Ingresar a mi Torre de Control <ArrowRight className="w-5 h-5" /></>
                )}
              </button>
            </div>
            
            <div className="flex items-center justify-center gap-2 mt-6 text-sm text-slate-500 bg-slate-50 py-3 rounded-xl border border-slate-100">
              <ShieldCheck className="w-4 h-4 text-[#14B8A6]" />
              <span>Conexión cifrada de extremo a extremo.</span>
            </div>
          </form>
        </div>
      </div>

      {/* Lado Derecho: Gráfico / Imagen Logística */}
      <div className="hidden lg:flex w-1/2 bg-slate-900 relative overflow-hidden items-center justify-center p-12">
        {/* Fondo Decorativo */}
        <div className="absolute inset-0 z-0 opacity-20">
          <div className="absolute top-0 right-0 w-full h-full bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-purple-800 via-slate-900 to-black"></div>
          {/* Simulación de un patrón de red/malla */}
          <svg className="absolute w-full h-full text-white" opacity="0.1" xmlns="http://www.w3.org/2000/svg">
             <defs>
               <pattern id="gridPattern" width="40" height="40" patternUnits="userSpaceOnUse">
                 <path d="M0 40V0H40" fill="none" stroke="currentColor" strokeWidth="1" />
               </pattern>
             </defs>
             <rect width="100%" height="100%" fill="url(#gridPattern)" />
          </svg>
        </div>

        <div className="relative z-10 max-w-lg text-white">
          <div className="bg-white/10 backdrop-blur-md border border-white/20 p-8 rounded-3xl shadow-2xl">
            <div className="w-16 h-16 bg-[#7C3AED] rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-purple-900/50">
               <Truck className="w-8 h-8 text-white" />
            </div>
            <h2 className="font-montserrat font-bold text-3xl mb-4 leading-tight">La infraestructura del Pacífico a tu alcance.</h2>
            <p className="text-slate-300 text-lg leading-relaxed mb-8">
              Asegura tu cadena de suministro, rastrea unidades satelitalmente y gestiona la documentación de tus embarques desde un solo lugar.
            </p>
            <div className="flex items-center gap-4">
              <div className="flex -space-x-4">
                {[1,2,3].map(i => (
                  <div key={i} className="w-10 h-10 rounded-full border-2 border-slate-900 bg-slate-700 flex items-center justify-center text-xs font-bold">
                    User
                  </div>
                ))}
              </div>
              <p className="text-sm text-slate-400">
                <strong className="text-white">500+</strong> empresas importadoras confían en MORF.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
