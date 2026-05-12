import React from 'react';

export default function Hero() {
  return (
    <section className="relative pt-32 pb-24 lg:pt-40 lg:pb-32 overflow-hidden bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
        <h1 className="font-montserrat font-extrabold text-4xl sm:text-5xl lg:text-6xl text-slate-900 leading-tight mb-6">
          Retiro Ágil de Contenedores en <span className="text-purple-600">Lázaro Cárdenas</span> y <span className="text-purple-600">Manzanillo.</span>
        </h1>
        <p className="text-lg sm:text-xl text-slate-600 mb-10 max-w-3xl mx-auto leading-relaxed">
          Asegura la disponibilidad de equipo terrestre (Sencillos y Full) y elimina los sobrecostos por almacenaje portuario. Visibilidad total hacia el Centro y Bajío.
        </p>
        <div className="flex justify-center">
          <button className="bg-purple-600 hover:bg-purple-700 text-white font-semibold text-lg py-4 px-10 rounded-full transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5">
            Ver Disponibilidad y Cotizar
          </button>
        </div>
      </div>
      
      {/* Decorative background elements */}
      <div className="absolute top-1/4 left-0 w-72 h-72 bg-purple-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
      <div className="absolute top-1/3 right-0 w-72 h-72 bg-teal-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>
    </section>
  );
}
