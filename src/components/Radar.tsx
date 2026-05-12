import React from 'react';
import { Anchor, Ship } from 'lucide-react';

export default function Radar() {
  return (
    <section className="py-16 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="font-montserrat font-bold text-3xl text-slate-900 mb-4">Radar de Operaciones</h2>
          <p className="text-slate-600">Estado en tiempo real de nuestra capacidad logística portuaria.</p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Tarjeta 1: Lázaro Cárdenas */}
          <div className="bg-white rounded-xl shadow-md hover:shadow-lg transition-shadow p-8 border border-slate-100 flex flex-col h-full">
            <div className="flex items-start justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <Anchor className="w-8 h-8 text-slate-700" />
                </div>
                <h3 className="font-montserrat font-bold text-xl text-slate-900">
                  Puerto de Lázaro Cárdenas
                </h3>
              </div>
            </div>
            
            <div className="flex items-center gap-2 mb-6">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-teal-500"></span>
              </span>
              <span className="text-sm font-medium text-slate-600">Estatus: Operando</span>
            </div>
            
            <div className="mt-auto pt-6 border-t border-slate-100">
              <p className="text-slate-500 text-sm mb-1">Capacidad actual</p>
              <p className="font-bold text-2xl text-slate-900">
                4 Unidades Disponibles <span className="text-teal-600 text-lg font-semibold">(Full)</span>
              </p>
            </div>
          </div>

          {/* Tarjeta 2: Manzanillo */}
          <div className="bg-white rounded-xl shadow-md hover:shadow-lg transition-shadow p-8 border border-slate-100 flex flex-col h-full">
            <div className="flex items-start justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <Ship className="w-8 h-8 text-slate-700" />
                </div>
                <h3 className="font-montserrat font-bold text-xl text-slate-900">
                  Puerto de Manzanillo
                </h3>
              </div>
            </div>
            
            <div className="flex items-center gap-2 mb-6">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-orange-500"></span>
              </span>
              <span className="text-sm font-medium text-slate-600">Estatus: Alta Saturación</span>
            </div>
            
            <div className="mt-auto pt-6 border-t border-slate-100">
              <p className="text-slate-500 text-sm mb-1">Capacidad actual</p>
              <p className="font-bold text-2xl text-slate-900">
                2 Unidades de Respaldo <span className="text-orange-500 text-lg font-semibold">(Sencillos)</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
