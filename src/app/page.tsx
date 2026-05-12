import Link from "next/link";
import { LayoutDashboard, ShieldAlert, MessageCircle } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-inter text-slate-900">
      {/* Header Minimalista */}
      <header className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <div className="flex-shrink-0 flex items-center gap-2">
              <span className="font-montserrat font-extrabold text-2xl text-slate-900 tracking-tight">
                MORF
              </span>
              <span className="font-montserrat font-normal text-xl text-slate-600">
                Logistics
              </span>
            </div>
            <div>
              <Link href="/login" className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-medium py-2.5 px-6 rounded-full transition-colors shadow-sm inline-block">
                Acceso
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-grow">
        {/* Hero Section */}
        <section className="relative pt-24 pb-16 lg:pt-32 lg:pb-32 overflow-hidden bg-slate-50">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
            <h1 className="font-montserrat font-extrabold text-4xl sm:text-5xl lg:text-6xl text-slate-900 leading-tight mb-6">
              Retiro Ágil de Contenedores con <span className="text-[#7C3AED] relative whitespace-nowrap">
                Visibilidad Total
                <span className="absolute bottom-1 left-0 w-full h-3 bg-[#7C3AED]/20 -z-10 -rotate-1"></span>
              </span>
            </h1>
            <p className="text-lg sm:text-xl text-slate-600 mb-10 max-w-3xl mx-auto leading-relaxed">
              La única operadora terrestre en México que te entrega una <strong>Torre de Control predictiva</strong>. Visualiza el estatus de tus unidades, descarga documentos y anticipa riesgos en ruta al instante.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/cotizador" className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-lg py-4 px-10 rounded-full transition-all shadow-lg hover:shadow-xl hover:-translate-y-1 w-full sm:w-auto">
                Cotizar Flete Terrestre
              </Link>
              <Link href="/login" className="bg-white border-2 border-slate-200 text-slate-700 hover:border-slate-300 font-semibold text-lg py-3.5 px-10 rounded-full transition-all shadow-sm hover:shadow-md hover:-translate-y-1 w-full sm:w-auto">
                Torre de Control
              </Link>
            </div>
          </div>
          
          {/* Formas decorativas suaves */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-3xl h-full bg-gradient-to-b from-purple-50/50 to-transparent -z-10 blur-3xl"></div>
        </section>

        {/* Visual Mockup - Real Screenshot */}
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 -mt-10 z-20">
          {/* Decorative Glow */}
          <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 to-teal-500/20 blur-[100px] -z-10 rounded-full"></div>
          
          <div className="bg-slate-800/5 p-2 md:p-3 rounded-[2rem] border border-slate-200/50 backdrop-blur-xl shadow-2xl">
            <img 
              src="/dashboard-screenshot.png" 
              alt="MORF Logistics Torre de Control" 
              className="rounded-3xl border border-slate-200 shadow-lg w-full object-cover"
            />
          </div>
        </div>

        {/* --- DIFERENCIADORES TECNOLÓGICOS --- */}
        <section className="py-24 bg-white border-y border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="font-montserrat font-bold text-3xl md:text-4xl text-slate-900 mb-4">No somos solo transporte, somos <span className="text-[#7C3AED]">tu socio tecnológico</span></h2>
              <p className="text-lg text-slate-600 max-w-2xl mx-auto">Nuestra infraestructura digital B2B te da control absoluto sobre tu cadena de suministro, mitigando la incertidumbre del transporte terrestre en México.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {/* Feature 1 */}
              <div className="flex flex-col items-center text-center p-8 rounded-3xl bg-slate-50 border border-slate-100 hover:shadow-xl transition-all hover:-translate-y-2 duration-300">
                <div className="bg-[#7C3AED]/10 p-5 rounded-full mb-6">
                  <LayoutDashboard className="w-8 h-8 text-[#7C3AED]" />
                </div>
                <h3 className="font-montserrat font-bold text-xl text-slate-900 mb-3">Elimina las llamadas y correos</h3>
                <p className="text-slate-600 leading-relaxed text-sm">Tu equipo y tus clientes acceden a un <strong>Dashboard 24/7</strong>. Visualiza el estatus de tus cajas, descarga la Carta Porte con un clic y entra a la cuenta espejo del GPS sin depender de un operador.</p>
              </div>

              {/* Feature 2 */}
              <div className="flex flex-col items-center text-center p-8 rounded-3xl bg-indigo-50 border border-indigo-100 hover:shadow-xl transition-all hover:-translate-y-2 duration-300 relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-[#7C3AED] text-white text-[10px] font-bold px-4 py-1.5 rounded-bl-xl uppercase tracking-wider">Predictivo</div>
                <div className="bg-indigo-100 p-5 rounded-full mb-6">
                  <ShieldAlert className="w-8 h-8 text-[#7C3AED]" />
                </div>
                <h3 className="font-montserrat font-bold text-xl text-slate-900 mb-3">Anticípate a los problemas</h3>
                <p className="text-slate-600 leading-relaxed text-sm">La inteligencia <strong>MORF Sentinel</strong> cruza reportes de clima satelital (Open-Meteo) y retenes de SCT en tiempo real. Te alertamos sobre bloqueos o tormentas ANTES de que afecten la llegada de tu carga a la planta.</p>
              </div>

              {/* Feature 3 */}
              <div className="flex flex-col items-center text-center p-8 rounded-3xl bg-[#25D366]/5 border border-[#25D366]/20 hover:shadow-xl transition-all hover:-translate-y-2 duration-300">
                <div className="bg-[#25D366]/10 p-5 rounded-full mb-6">
                  <MessageCircle className="w-8 h-8 text-[#25D366]" />
                </div>
                <h3 className="font-montserrat font-bold text-xl text-slate-900 mb-3">Protocolos de emergencia rápidos</h3>
                <p className="text-slate-600 leading-relaxed text-sm">¿La IA detectó riesgo en Michoacán? La plataforma despliega automáticamente un <strong>Agente de Respuesta en WhatsApp</strong> que conecta la alerta con nuestro C4 para coordinar rutas alternas al instante.</p>
              </div>
            </div>
          </div>
        </section>
        {/* --- FIN DIFERENCIADORES --- */}
      </main>
      
      <footer className="bg-slate-900 text-slate-400 py-8 text-center text-sm mt-10">
        <p>&copy; {new Date().getFullYear()} MORF Logistics. Software B2B de Clase Mundial.</p>
      </footer>
    </div>
  );
}
