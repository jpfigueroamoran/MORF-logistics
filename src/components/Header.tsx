import React from 'react';

export default function Header() {
  return (
    <header className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          <div className="flex-shrink-0 flex items-center gap-2">
            <span className="font-montserrat font-bold text-2xl text-slate-900 tracking-tight">
              MORF
            </span>
            <span className="font-montserrat font-normal text-xl text-slate-600">
              Logistics
            </span>
          </div>
          <div>
            <button className="bg-purple-600 hover:bg-purple-700 text-white font-medium py-2.5 px-6 rounded-full transition-colors shadow-sm hover:shadow-md">
              Cotizar Transporte
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
