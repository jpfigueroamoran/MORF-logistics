import LogisticsCalculator from "@/components/LogisticsCalculator";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function CotizadorPage() {
  return (
    <div className="min-h-screen bg-slate-50 font-inter text-slate-900">
      {/* Header Minimalista */}
      <header className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <Link href="/" className="flex-shrink-0 flex items-center gap-2 hover:opacity-80 transition-opacity">
              <ArrowLeft className="w-5 h-5 text-slate-400" />
              <span className="font-montserrat font-extrabold text-2xl text-slate-900 tracking-tight">
                MORF
              </span>
              <span className="font-montserrat font-normal text-xl text-slate-600 hidden sm:inline-block">
                Logistics
              </span>
            </Link>
            <div>
              <Link href="/login" className="text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors">
                Ingresar a Torre de Control &rarr;
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="pt-12">
        <div className="text-center mb-8 px-4">
          <h1 className="font-montserrat font-bold text-3xl sm:text-4xl text-slate-900 mb-3">Simulador SCT y Viabilidad</h1>
          <p className="text-slate-600 max-w-2xl mx-auto">Calcula la configuración técnica ideal para el peso de tu contenedor y solicita asignación de equipo al instante.</p>
        </div>
        
        <LogisticsCalculator />
      </main>
    </div>
  );
}
