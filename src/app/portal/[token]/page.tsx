import { validateToken } from '@/app/actions/invitaciones';
import CarrierConfirmButton from '@/components/CarrierConfirmButton';
import {
  MapPin, Clock, Package, ExternalLink, ShieldCheck,
  Truck, AlertCircle, FileText, Globe, Hash, Building,
  CheckCircle2, Paperclip,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-[11px] text-slate-400 uppercase tracking-wider mb-0.5">{label}</p>
      <p className="font-semibold text-slate-800 text-sm">{value}</p>
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
      <h3 className="font-bold text-slate-900 flex items-center gap-2 text-base">
        <Icon className="w-5 h-5 text-purple-500" /> {title}
      </h3>
      {children}
    </div>
  );
}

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

  const { viaje, nombreAgencia, tipo, expiresAt } = result;
  const isCarrier = tipo === 'transportista';
  const expires = new Date(expiresAt!);
  const msLeft = expires.getTime() - Date.now();
  const hoursLeft = Math.floor(msLeft / (1000 * 60 * 60));
  const minutesLeft = Math.floor((msLeft % (1000 * 60 * 60)) / (1000 * 60));

  const cp = viaje!.datosCartaPorte;
  // Soporte para campo viejo (mercancia) y nuevo (carga)
  const carga = cp?.carga ?? cp?.mercancia ?? null;
  const origenCP = cp?.origen ?? null;
  const destinoCP = cp?.destino ?? null;

  const formatAddr = (u: any) => {
    if (!u) return null;
    const parts = [u.calle, u.numExterior ? `#${u.numExterior}` : null, u.colonia, u.municipio, u.estado, u.cp].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : null;
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* Header */}
      <div className="bg-slate-900 px-6 py-4 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-white font-extrabold text-xl tracking-tight">MORF</span>
            <span className="text-slate-400 font-light text-lg">Logistics</span>
            <span className="bg-slate-700 text-slate-300 text-xs font-medium px-3 py-1 rounded-full">
            {isCarrier ? 'Portal Transportista' : 'Portal Agencia'}
          </span>
          </div>
          <div className="flex items-center gap-2 text-amber-400 text-sm font-medium">
            <Clock className="w-4 h-4" />
            <span>{hoursLeft > 0 ? `${hoursLeft}h ${minutesLeft}m` : `${minutesLeft}m`} restantes</span>
          </div>
        </div>
      </div>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-5">
        {/* Encabezado */}
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Información de Embarque</h1>
          <p className="text-slate-500 mt-1">
            {isCarrier ? 'Expediente operativo para' : 'Acceso de solo lectura para'}{' '}
            <span className="font-semibold text-slate-700">{nombreAgencia}</span>
          </p>
        </div>

        {/* Datos generales */}
        <Section title="Embarque" icon={Package}>
          <div className="grid grid-cols-2 gap-4">
            <InfoRow label="Contenedor" value={viaje!.contenedor} />
            <InfoRow label="Número BL" value={viaje!.numeroBL} />
            <InfoRow label="Origen" value={viaje!.origen} />
            <InfoRow label="Destino" value={viaje!.destino} />
            <InfoRow label="ETA" value={viaje!.eta} />
            <div>
              <p className="text-[11px] text-slate-400 uppercase tracking-wider mb-1">Estatus</p>
              <span className="inline-block bg-purple-100 text-purple-700 text-xs font-bold px-3 py-1 rounded-full">
                {viaje!.estatus}
              </span>
            </div>
          </div>

          {/* Progreso */}
          <div className="pt-2">
            <div className="flex justify-between text-xs text-slate-500 mb-1.5">
              <span>Progreso de ruta</span>
              <span className="font-bold text-purple-600">{viaje!.progreso}%</span>
            </div>
            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-purple-500 to-teal-400 rounded-full transition-all" style={{ width: `${viaje!.progreso}%` }} />
            </div>
          </div>

          {viaje!.alerta && (
            <div className="flex items-start gap-2 bg-amber-50 text-amber-700 text-sm font-medium px-4 py-3 rounded-xl border border-amber-100">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {viaje!.alerta}
            </div>
          )}
        </Section>

        {/* Datos aduanales */}
        {viaje!.datosAduanales && (
          <Section title="Datos Aduanales" icon={Globe}>
            <div className="grid grid-cols-2 gap-4">
              <InfoRow label="Tipo de Operación" value={viaje!.datosAduanales.tipoOperacion} />
              <InfoRow label="Pedimento" value={viaje!.datosAduanales.pedimento} />
              <InfoRow label="Agente Aduanal" value={viaje!.datosAduanales.agenteAduanal} />
              <InfoRow label="Sellos Físicos" value={viaje!.datosAduanales.sellosFisicos} />
            </div>
          </Section>
        )}

        {/* Carta Porte — Remitente / Destinatario */}
        {cp && (
          <Section title="Instrucciones de Embarque" icon={FileText}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Remitente */}
              {origenCP && (
                <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5" /> Remitente (Origen)
                  </p>
                  <InfoRow label="Razón Social" value={origenCP.razonSocial} />
                  <InfoRow label="RFC" value={origenCP.rfc} />
                  <InfoRow label="C.P." value={origenCP.cp} />
                  {formatAddr(origenCP) && <InfoRow label="Dirección" value={formatAddr(origenCP)} />}
                  {origenCP.pais && origenCP.pais !== 'MEX' && <InfoRow label="País" value={origenCP.pais} />}
                </div>
              )}
              {/* Destinatario */}
              {destinoCP && (
                <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-purple-500" /> Destinatario
                  </p>
                  <InfoRow label="Razón Social" value={destinoCP.razonSocial} />
                  <InfoRow label="RFC" value={destinoCP.rfc} />
                  <InfoRow label="C.P." value={destinoCP.cp} />
                  {formatAddr(destinoCP) && <InfoRow label="Dirección" value={formatAddr(destinoCP)} />}
                  {destinoCP.pais && destinoCP.pais !== 'MEX' && <InfoRow label="País" value={destinoCP.pais} />}
                </div>
              )}
            </div>

            {/* Mercancía */}
            {carga && (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Mercancía</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <InfoRow label="Descripción" value={carga.descripcion} />
                  <InfoRow label="Peso Bruto" value={carga.pesoBruto ? `${carga.pesoBruto} Ton` : null} />
                  <InfoRow label="Valor Declarado" value={carga.valorDeclarado ? `$${Number(carga.valorDeclarado).toLocaleString('es-MX')} ${carga.moneda ?? 'MXN'}` : null} />
                  {carga.cantidad && <InfoRow label="Cantidad" value={`${carga.cantidad}${carga.claveUnidad ? ` ${carga.claveUnidad}` : ''}`} />}
                  <InfoRow label="Clave Producto SAT" value={carga.claveProdSAT} />
                  <InfoRow label="Fracción Arancelaria" value={carga.fraccionArancelaria} />
                </div>
                {carga.materialPeligroso && (
                  <div className="flex items-center gap-2 bg-red-50 text-red-700 text-xs font-bold px-3 py-2 rounded-lg border border-red-200">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Material Peligroso{carga.cveMaterialPeligroso ? ` — ${carga.cveMaterialPeligroso}` : ''}
                  </div>
                )}
              </div>
            )}

            {/* Operación internacional */}
            {cp.transpInternac && (
              <div className="flex flex-wrap gap-4 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-200">
                  <Globe className="w-3.5 h-3.5" />
                  Operación Internacional · {cp.entradaSalidaMerc ?? '—'}
                </div>
                {cp.paisOrigenDestino && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg">
                    <Hash className="w-3.5 h-3.5" /> País: {cp.paisOrigenDestino}
                  </div>
                )}
              </div>
            )}

            {/* Cita de terminal */}
            {cp.fechaHoraCita && (
              <div className="flex items-center gap-2 bg-purple-50 text-purple-700 text-sm font-semibold px-4 py-3 rounded-xl border border-purple-100 mt-1">
                <Clock className="w-4 h-4 shrink-0" />
                Cita terminal: {new Date(cp.fechaHoraCita).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}
              </div>
            )}

            {/* Documentos adjuntos */}
            {(cp.facturaUrl || cp.maniobrasUrl || cp.comprobanteCitaUrl || viaje!.cartaPorteUrl || viaje!.podUrl) && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5" /> Documentos
                </p>
                <div className="flex flex-wrap gap-2">
                  {viaje!.cartaPorteUrl && (
                    <a href={viaje!.cartaPorteUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-2 bg-purple-50 border border-purple-200 text-purple-700 rounded-lg text-xs font-semibold hover:bg-purple-100 transition-colors">
                      <FileText className="w-3.5 h-3.5" /> Carta Porte PDF
                    </a>
                  )}
                  {cp.facturaUrl && (
                    <a href={cp.facturaUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-2 bg-teal-50 border border-teal-200 text-teal-700 rounded-lg text-xs font-semibold hover:bg-teal-100 transition-colors">
                      <FileText className="w-3.5 h-3.5" /> {cp.facturaFileName ?? 'Factura'}
                    </a>
                  )}
                  {cp.maniobrasUrl && (
                    <a href={cp.maniobrasUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg text-xs font-semibold hover:bg-indigo-100 transition-colors">
                      <FileText className="w-3.5 h-3.5" /> {cp.maniobrasFileName ?? 'Maniobras'}
                    </a>
                  )}
                  {cp.comprobanteCitaUrl && (
                    <a href={cp.comprobanteCitaUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-2 bg-amber-50 border border-amber-200 text-amber-700 rounded-lg text-xs font-semibold hover:bg-amber-100 transition-colors">
                      <FileText className="w-3.5 h-3.5" /> {cp.comprobanteFileName ?? 'Comprobante Cita'}
                    </a>
                  )}
                  {viaje!.podUrl && (
                    <a href={viaje!.podUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs font-semibold hover:bg-emerald-100 transition-colors">
                      <CheckCircle2 className="w-3.5 h-3.5" /> POD — Prueba de Entrega
                    </a>
                  )}
                </div>
              </div>
            )}
          </Section>
        )}

        {/* Unidad y chofer */}
        {viaje!.unidad && (
          <Section title="Unidad y Operador" icon={Truck}>
            <div className="grid grid-cols-2 gap-4">
              <InfoRow label="Placa" value={viaje!.unidad.placa} />
              <InfoRow label="Tipo de Unidad" value={viaje!.unidad.tipoUnidad} />
              <InfoRow label="Número Económico" value={viaje!.unidad.numeroEconomico} />
              <InfoRow label="Operador" value={viaje!.unidad.nombreChofer} />
            </div>
          </Section>
        )}

        {/* GPS */}
        {viaje!.cuentaEspejoUrl && (
          <Section title="Rastreo en Tiempo Real" icon={Truck}>
            <a href={viaje!.cuentaEspejoUrl} target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 bg-teal-500 hover:bg-teal-600 text-white font-semibold py-3 px-6 rounded-xl transition-colors w-full">
              Ver ubicación GPS <ExternalLink className="w-4 h-4" />
            </a>
          </Section>
        )}

        {/* Confirmación de entrega — solo transportista */}
        {isCarrier && (
          <CarrierConfirmButton
            token={token}
            viajeId={viaje!.contenedor}
            alreadyConfirmed={!!(viaje as any).firmaTransportista?.receptor}
            firmaInfo={(viaje as any).firmaTransportista ?? null}
          />
        )}

        {/* Footer */}
        <div className="flex items-center justify-center gap-2 text-sm text-slate-400 py-6">
          <ShieldCheck className="w-4 h-4 text-teal-400" />
          <span>{isCarrier ? 'Expediente operativo' : 'Solo lectura'} · Expira {expires.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</span>
        </div>
      </main>
    </div>
  );
}
