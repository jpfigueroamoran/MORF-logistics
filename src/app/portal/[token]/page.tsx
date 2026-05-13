import { validateToken } from '@/app/actions/invitaciones';
import { MapPin, Clock, Package, ExternalLink, ShieldCheck, Truck, AlertCircle } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function PortalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await validateToken(token);

  if (!result.valid) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8 font-sans">
        <div className="bg-white rounded-2xl shadow-lg p-10 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="w-8 h-8 text-red-400" />
          </div>
          <h1 className="font-bold text-xl text-slate-900 mb-2">Acceso no disponible</h1>
          <p className="text-slate-500">{result.error ?? 'Este link no es válido o ha expirado.'}</p>
          <p className="text-sm text-slate-400 mt-4">Solicita un nuevo acceso a tu contacto en la empresa importadora.</p>
        </div>
      </div>
    );
  }

  const { viaje, nombreAgencia, expiresAt } = result;
  const expires = new Date(expiresAt!);
  const msLeft = expires.getTime() - Date.now();
  const hoursLeft = Math.floor(msLeft / (1000 * 60 * 60));
  const minutesLeft = Math.floor((msLeft % (1000 * 60 * 60)) / (1000 * 60));

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* Header */}
      <div className="bg-slate-900 px-6 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-white font-extrabold text-xl tracking-tight">MORF</span>
            <span className="text-slate-400 font-light text-lg">Logistics</span>
            <span className="bg-slate-700 text-slate-300 text-xs font-medium px-3 py-1 rounded-full">Portal Agencia</span>
          </div>
          <div className="flex items-center gap-2 text-amber-400 text-sm font-medium">
            <Clock className="w-4 h-4" />
            <span>Expira en {hoursLeft}h {minutesLeft}m</span>
          </div>
        </div>
      </div>

      <main className="max-w-2xl mx-auto px-4 py-10 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Información de Embarque</h1>
          <p className="text-slate-500 mt-1">Acceso de solo lectura para <span className="font-semibold text-slate-700">{nombreAgencia}</span></p>
        </div>

        {/* Viaje principal */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Contenedor</p>
              <h2 className="text-xl font-bold text-slate-900">{viaje!.contenedor}</h2>
            </div>
            <span className="bg-purple-100 text-purple-700 text-sm font-semibold px-3 py-1.5 rounded-full">
              {viaje!.estatus}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                <MapPin className="w-3 h-3" /> Origen
              </p>
              <p className="font-semibold text-slate-800">{viaje!.origen}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-purple-500" /> Destino
              </p>
              <p className="font-semibold text-slate-800">{viaje!.destino}</p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <div className="flex justify-between text-sm text-slate-600 mb-2">
              <span>Progreso de ruta</span>
              <span className="font-semibold text-purple-600">{viaje!.progreso}%</span>
            </div>
            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-teal-400 rounded-full transition-all"
                style={{ width: `${viaje!.progreso}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-4 border-t border-slate-100">
            <div className="p-2 bg-slate-50 rounded-lg">
              <Clock className="w-4 h-4 text-slate-500" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Llegada Estimada (ETA)</p>
              <p className="font-semibold text-slate-900">{viaje!.eta}</p>
            </div>
          </div>

          {viaje!.alerta && (
            <div className="flex items-center gap-2 bg-amber-50 text-amber-700 text-sm font-medium px-4 py-3 rounded-xl border border-amber-100">
              <AlertCircle className="w-4 h-4 shrink-0" /> {viaje!.alerta}
            </div>
          )}
        </div>

        {/* GPS */}
        {viaje!.cuentaEspejoUrl && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Truck className="w-5 h-5 text-teal-500" /> Rastreo en Tiempo Real
            </h3>
            <a
              href={viaje!.cuentaEspejoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 bg-teal-500 hover:bg-teal-600 text-white font-semibold py-3 px-6 rounded-xl transition-colors"
            >
              Ver ubicación GPS <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        )}

        {/* Carta Porte */}
        {viaje!.datosCartaPorte && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-purple-500" /> Datos de Carta Porte
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              {viaje!.datosCartaPorte.origen?.razonSocial && (
                <div>
                  <p className="text-xs text-slate-400 mb-1">Exportador</p>
                  <p className="font-medium text-slate-800">{viaje!.datosCartaPorte.origen.razonSocial}</p>
                </div>
              )}
              {viaje!.datosCartaPorte.destino?.razonSocial && (
                <div>
                  <p className="text-xs text-slate-400 mb-1">Receptor</p>
                  <p className="font-medium text-slate-800">{viaje!.datosCartaPorte.destino.razonSocial}</p>
                </div>
              )}
              {viaje!.datosCartaPorte.mercancia?.descripcion && (
                <div className="col-span-2">
                  <p className="text-xs text-slate-400 mb-1">Mercancía</p>
                  <p className="font-medium text-slate-800">{viaje!.datosCartaPorte.mercancia.descripcion}</p>
                </div>
              )}
            </div>
            {viaje!.cartaPorteUrl && (
              <a
                href={viaje!.cartaPorteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 text-purple-600 hover:text-purple-700 text-sm font-semibold"
              >
                Descargar PDF Carta Porte <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-sm text-slate-400 py-4">
          <ShieldCheck className="w-4 h-4 text-teal-400" />
          <span>Solo lectura · Expira {expires.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</span>
        </div>
      </main>
    </div>
  );
}
