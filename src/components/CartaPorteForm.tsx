"use client";

import { useState, useRef } from 'react';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';
import {
  submitCartaPorteData,
  ESTADOS_SAT, PAISES_SAT, CLAVES_UNIDAD_SAT,
  type CartaPorteData, type UbicacionCP, type CargaCP,
} from '@/app/actions/cartaPorte';
import {
  Loader2, FileCheck, Building, MapPin, Package, Calendar,
  Paperclip, X, Upload, Truck, AlertCircle, CalendarClock,
  Globe, ChevronDown, ChevronUp, Pencil, CheckCircle2,
} from 'lucide-react';

// ── RFC Validation ───────────────────────────────────────────────────────────
const RFC_REGEX = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/i;
function validateRFC(rfc: string): string | null {
  if (!rfc) return 'El RFC es requerido';
  if (!RFC_REGEX.test(rfc.trim())) return 'Formato inválido. Ej: CACX490401KG8 o ABC010203AB1';
  return null;
}

// ── File Upload ──────────────────────────────────────────────────────────────
async function uploadFile(file: File, viajeId: string, type: 'factura' | 'maniobras' | 'comprobante'): Promise<string> {
  const ext = file.name.split('.').pop() ?? 'bin';
  const path = `viajes/${viajeId}/${type}/${Date.now()}.${ext}`;
  const fileRef = storageRef(storage, path);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}

// ── FilePicker ───────────────────────────────────────────────────────────────
interface FilePickerProps {
  label: string;
  hint: string;
  color: 'teal' | 'indigo' | 'amber';
  accept: string;
  file: File | null;
  existingName?: string;
  existingUrl?: string;
  onSelect: (f: File | null) => void;
  uploading: boolean;
}

function FilePicker({ label, hint, color, accept, file, existingName, existingUrl, onSelect, uploading }: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const colors = color === 'teal'
    ? { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-800', hint: 'text-teal-700', dashed: 'border-teal-300 hover:border-teal-500 text-teal-700 hover:bg-teal-50', icon: 'text-teal-600', badge: 'border-teal-300' }
    : color === 'indigo'
    ? { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-800', hint: 'text-indigo-700', dashed: 'border-indigo-300 hover:border-indigo-500 text-indigo-700 hover:bg-indigo-50', icon: 'text-indigo-600', badge: 'border-indigo-300' }
    : { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800', hint: 'text-amber-700', dashed: 'border-amber-300 hover:border-amber-500 text-amber-700 hover:bg-amber-50', icon: 'text-amber-600', badge: 'border-amber-300' };

  const displayFile = file ?? null;
  const hasExisting = !!existingName && !file;

  return (
    <div className={`p-4 ${colors.bg} rounded-xl border ${colors.border}`}>
      <h4 className={`font-bold ${colors.text} flex items-center gap-2 mb-1`}>
        <Paperclip className="w-4 h-4" /> {label}
      </h4>
      <p className={`text-xs ${colors.hint} mb-3`}>{hint}</p>
      <input ref={inputRef} type="file" accept={accept} onChange={e => onSelect(e.target.files?.[0] ?? null)} className="hidden" />
      {displayFile ? (
        <div className={`flex items-center gap-3 bg-white border ${colors.badge} rounded-lg px-4 py-2.5`}>
          {uploading ? <Loader2 className={`w-4 h-4 ${colors.icon} shrink-0 animate-spin`} /> : <Paperclip className={`w-4 h-4 ${colors.icon} shrink-0`} />}
          <span className="text-sm text-slate-700 font-medium truncate flex-1">{displayFile.name}</span>
          {!uploading && (
            <button type="button" onClick={() => { onSelect(null); if (inputRef.current) inputRef.current.value = ''; }} className="text-slate-400 hover:text-red-500 transition-colors shrink-0">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : hasExisting ? (
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-2 flex-1 bg-white border ${colors.badge} rounded-lg px-3 py-2`}>
            <CheckCircle2 className={`w-4 h-4 ${colors.icon} shrink-0`} />
            {existingUrl ? (
              <a href={existingUrl} target="_blank" rel="noopener noreferrer" className={`text-xs font-medium ${colors.icon} truncate flex-1 hover:underline`}>{existingName}</a>
            ) : (
              <span className="text-xs font-medium text-slate-600 truncate flex-1">{existingName}</span>
            )}
          </div>
          <button type="button" onClick={() => inputRef.current?.click()} className={`text-xs font-bold ${colors.text} border ${colors.border} bg-white px-2 py-2 rounded-lg hover:opacity-80 transition-opacity whitespace-nowrap`}>
            Reemplazar
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => inputRef.current?.click()}
          className={`w-full flex items-center justify-center gap-2 border-2 border-dashed ${colors.dashed} bg-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-all`}>
          <Upload className="w-4 h-4" /> Seleccionar archivo
        </button>
      )}
    </div>
  );
}

// ── UbicacionForm ────────────────────────────────────────────────────────────
interface UbicacionFormProps {
  title: string;
  icon: React.ReactNode;
  values: Partial<UbicacionCP>;
  onChange: (field: keyof UbicacionCP, value: string) => void;
  rfcError?: string | null;
}

function UbicacionForm({ title, icon, values, onChange, rfcError }: UbicacionFormProps) {
  const [showDir, setShowDir] = useState(!!(values.calle || values.municipio));

  return (
    <div className="space-y-4 p-5 bg-slate-50 rounded-xl border border-slate-100">
      <h4 className="font-bold text-slate-800 flex items-center gap-2">{icon} {title}</h4>
      <div className="space-y-2">
        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Razón Social *</label>
        <input required type="text" value={values.razonSocial ?? ''} onChange={e => onChange('razonSocial', e.target.value)}
          className="w-full px-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
          placeholder="Importaciones SA de CV" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">RFC *</label>
          <input required type="text" value={values.rfc ?? ''} onChange={e => onChange('rfc', e.target.value.toUpperCase())}
            className={`w-full px-4 py-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-purple-500 text-sm uppercase ${rfcError ? 'border-red-400 bg-red-50' : 'border-slate-200'}`}
            placeholder="XAXX010101000" maxLength={13} />
          {rfcError && <p className="text-xs text-red-600">{rfcError}</p>}
        </div>
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">C.P. *</label>
          <input required type="text" value={values.cp ?? ''} onChange={e => onChange('cp', e.target.value)}
            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
            placeholder="28200" maxLength={5} />
        </div>
      </div>

      {/* Dirección completa (SAT CP 3.0) */}
      <button type="button" onClick={() => setShowDir(v => !v)}
        className="flex items-center gap-1.5 text-xs font-semibold text-purple-600 hover:text-purple-800 transition-colors">
        {showDir ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        Dirección completa — Complemento Carta Porte 3.0
      </button>

      {showDir && (
        <div className="space-y-3 pt-1 border-t border-slate-200">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Calle</label>
              <input type="text" value={values.calle ?? ''} onChange={e => onChange('calle', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                placeholder="Av. del Puerto" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Núm. Ext.</label>
              <input type="text" value={values.numExterior ?? ''} onChange={e => onChange('numExterior', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                placeholder="100" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Colonia</label>
            <input type="text" value={values.colonia ?? ''} onChange={e => onChange('colonia', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
              placeholder="Centro" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Municipio / Alcaldía</label>
              <input type="text" value={values.municipio ?? ''} onChange={e => onChange('municipio', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                placeholder="Veracruz" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Estado</label>
              <select value={values.estado ?? ''} onChange={e => onChange('estado', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm bg-white">
                <option value="">— Selecciona —</option>
                {Object.entries(ESTADOS_SAT).map(([clave, nombre]) => (
                  <option key={clave} value={clave}>{clave} — {nombre}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">País</label>
            <select value={values.pais ?? 'MEX'} onChange={e => onChange('pais', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm bg-white">
              {Object.entries(PAISES_SAT).map(([clave, nombre]) => (
                <option key={clave} value={clave}>{clave} — {nombre}</option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────

interface CartaPorteFormProps {
  viajeId: string;
  onSuccess: () => void;
  initialData?: CartaPorteData;
}

export default function CartaPorteForm({ viajeId, onSuccess, initialData }: CartaPorteFormProps) {
  const isEdit = !!initialData;

  // File state
  const [facturaFile, setFacturaFile] = useState<File | null>(null);
  const [maniobrasFile, setManiobrasFile] = useState<File | null>(null);
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null);
  const [uploadingFactura, setUploadingFactura] = useState(false);
  const [uploadingManiobras, setUploadingManiobras] = useState(false);
  const [uploadingComprobante, setUploadingComprobante] = useState(false);

  // Ubicaciones
  const [origen, setOrigen] = useState<Partial<UbicacionCP>>(initialData?.origen ?? { pais: 'MEX' });
  const [destino, setDestino] = useState<Partial<UbicacionCP>>(initialData?.destino ?? { pais: 'MEX' });
  const [rfcOrigenError, setRfcOrigenError] = useState<string | null>(null);
  const [rfcDestinoError, setRfcDestinoError] = useState<string | null>(null);

  // Carga
  const [carga, setCarga] = useState<Partial<CargaCP>>(initialData?.carga ?? { moneda: 'MXN' });
  const [showSATFields, setShowSATFields] = useState(!!(initialData?.carga?.claveProdSAT || initialData?.carga?.claveUnidad));
  const [materialPeligroso, setMaterialPeligroso] = useState(initialData?.carga?.materialPeligroso ?? false);

  // Días libres
  const [fechaVencimiento, setFechaVencimiento] = useState(initialData?.fechaVencimientoDiasLibres ?? '');

  // Cita terminal
  const [fechaHoraCita, setFechaHoraCita] = useState(initialData?.fechaHoraCita ?? '');

  // Internacional
  const [transpInternac, setTranspInternac] = useState(initialData?.transpInternac ?? false);
  const [entradaSalida, setEntradaSalida] = useState<'Entrada' | 'Salida'>(initialData?.entradaSalidaMerc ?? 'Entrada');
  const [paisOrigen, setPaisOrigen] = useState(initialData?.paisOrigenDestino ?? '');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOrigenChange = (field: keyof UbicacionCP, value: string) => {
    setOrigen(prev => ({ ...prev, [field]: value }));
    if (field === 'rfc') setRfcOrigenError(null);
  };
  const handleDestinoChange = (field: keyof UbicacionCP, value: string) => {
    setDestino(prev => ({ ...prev, [field]: value }));
    if (field === 'rfc') setRfcDestinoError(null);
  };
  const handleCargaChange = (field: keyof CargaCP, value: string | number | boolean) => {
    setCarga(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    setError(null);

    // RFC validation
    const rfcOE = validateRFC(origen.rfc ?? '');
    const rfcDE = validateRFC(destino.rfc ?? '');
    setRfcOrigenError(rfcOE);
    setRfcDestinoError(rfcDE);
    if (rfcOE || rfcDE) return;

    setIsSubmitting(true);

    let facturaUrl = initialData?.facturaUrl;
    let maniobrasUrl = initialData?.maniobrasUrl;
    let comprobanteCitaUrl = initialData?.comprobanteCitaUrl;

    try {
      if (facturaFile) { setUploadingFactura(true); facturaUrl = await uploadFile(facturaFile, viajeId, 'factura'); setUploadingFactura(false); }
      if (maniobrasFile) { setUploadingManiobras(true); maniobrasUrl = await uploadFile(maniobrasFile, viajeId, 'maniobras'); setUploadingManiobras(false); }
      if (comprobanteFile) { setUploadingComprobante(true); comprobanteCitaUrl = await uploadFile(comprobanteFile, viajeId, 'comprobante'); setUploadingComprobante(false); }
    } catch {
      setUploadingFactura(false); setUploadingManiobras(false); setUploadingComprobante(false);
      setError('Error al subir archivos. Verifica tu conexión e intenta de nuevo.');
      setIsSubmitting(false);
      return;
    }

    const data: CartaPorteData = {
      origen: origen as UbicacionCP,
      destino: destino as UbicacionCP,
      carga: { ...carga, materialPeligroso, pesoBruto: Number(carga.pesoBruto), valorDeclarado: Number(carga.valorDeclarado), cantidad: carga.cantidad ? Number(carga.cantidad) : undefined } as CargaCP,
      transpInternac,
      entradaSalidaMerc: transpInternac ? entradaSalida : undefined,
      paisOrigenDestino: transpInternac ? paisOrigen : undefined,
      fechaVencimientoDiasLibres: fechaVencimiento,
      facturaUrl,
      facturaFileName: facturaFile?.name ?? initialData?.facturaFileName,
      maniobrasUrl,
      maniobrasFileName: maniobrasFile?.name ?? initialData?.maniobrasFileName,
      fechaHoraCita: fechaHoraCita || undefined,
      comprobanteCitaUrl,
      comprobanteFileName: comprobanteFile?.name ?? initialData?.comprobanteFileName,
    };

    const result = await submitCartaPorteData(viajeId, data, isEdit);
    setIsSubmitting(false);
    if (result.success) { onSuccess(); }
    else { setError(result.error || 'Ocurrió un error al guardar los datos.'); }
  };

  const isUploading = uploadingFactura || uploadingManiobras || uploadingComprobante;

  return (
    <div className="bg-white rounded-2xl border border-purple-200 shadow-md overflow-hidden relative">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-teal-400" />

      <div className="p-6 md:p-8">
        <div className="flex items-start justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-purple-50 rounded-full flex items-center justify-center shrink-0">
              {isEdit ? <Pencil className="w-5 h-5 text-purple-600" /> : <FileCheck className="w-6 h-6 text-purple-600" />}
            </div>
            <div>
              <h3 className="font-montserrat font-bold text-xl text-slate-900">
                {isEdit ? 'Editar Instrucciones de Embarque' : 'Instrucciones de Embarque'}
              </h3>
              <p className="text-sm text-slate-500">
                {isEdit
                  ? `Versión ${(initialData?._version ?? 0) + 1} · Los campos marcados con * son obligatorios`
                  : 'Datos fiscales, documentos y cita de terminal para el complemento Carta Porte SAT.'}
              </p>
            </div>
          </div>
          {isEdit && (
            <span className="shrink-0 text-xs font-bold bg-amber-100 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-full">
              Modo edición
            </span>
          )}
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">

          {/* ORIGEN / DESTINO */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <UbicacionForm
              title="Remitente (Origen)"
              icon={<Building className="w-4 h-4 text-slate-400" />}
              values={origen}
              onChange={handleOrigenChange}
              rfcError={rfcOrigenError}
            />
            <UbicacionForm
              title="Destinatario"
              icon={<MapPin className="w-4 h-4 text-purple-500" />}
              values={destino}
              onChange={handleDestinoChange}
              rfcError={rfcDestinoError}
            />
          </div>

          {/* MERCANCÍA */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-4">
            <h4 className="font-bold text-slate-800 flex items-center gap-2">
              <Package className="w-4 h-4 text-slate-400" /> Detalles de la Mercancía
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-1 space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Descripción *</label>
                <input required type="text" value={carga.descripcion ?? ''} onChange={e => handleCargaChange('descripcion', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                  placeholder="Refacciones Automotrices" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Peso Bruto Real (Ton) *</label>
                <div className="relative">
                  <input required type="number" step="0.001" min="0.001" value={carga.pesoBruto ?? ''}
                    onChange={e => handleCargaChange('pesoBruto', e.target.value)}
                    className="w-full pl-4 pr-12 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                    placeholder="22.5" />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">TN</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Valor Declarado *</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">$</span>
                  <input required type="number" min="1" value={carga.valorDeclarado ?? ''}
                    onChange={e => handleCargaChange('valorDeclarado', e.target.value)}
                    className="w-full pl-8 pr-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                    placeholder="1500000" />
                </div>
              </div>
            </div>

            {/* SAT Fields toggle */}
            <button type="button" onClick={() => setShowSATFields(v => !v)}
              className="flex items-center gap-1.5 text-xs font-semibold text-purple-600 hover:text-purple-800 transition-colors mt-1">
              {showSATFields ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              Campos SAT adicionales — Complemento Carta Porte
            </button>

            {showSATFields && (
              <div className="pt-3 border-t border-slate-100 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Cantidad</label>
                    <input type="number" min="1" step="1" value={carga.cantidad ?? ''}
                      onChange={e => handleCargaChange('cantidad', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                      placeholder="100" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Clave Unidad SAT</label>
                    <select value={carga.claveUnidad ?? ''} onChange={e => handleCargaChange('claveUnidad', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm bg-white">
                      <option value="">— Selecciona —</option>
                      {CLAVES_UNIDAD_SAT.map(u => (
                        <option key={u.clave} value={u.clave}>{u.clave} — {u.descripcion}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Moneda</label>
                    <select value={carga.moneda ?? 'MXN'} onChange={e => handleCargaChange('moneda', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm bg-white">
                      <option value="MXN">MXN — Peso Mexicano</option>
                      <option value="USD">USD — Dólar Americano</option>
                      <option value="EUR">EUR — Euro</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Clave Producto SAT
                      <span className="ml-1 font-normal normal-case text-slate-400">(ClaveProdServCP)</span>
                    </label>
                    <input type="text" value={carga.claveProdSAT ?? ''} onChange={e => handleCargaChange('claveProdSAT', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                      placeholder="78101702" maxLength={10} />
                    <p className="text-xs text-slate-400">Consulta el catálogo en sat.gob.mx → Complemento Carta Porte</p>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Fracción Arancelaria
                      <span className="ml-1 font-normal normal-case text-slate-400">(importaciones / exportaciones)</span>
                    </label>
                    <input type="text" value={carga.fraccionArancelaria ?? ''} onChange={e => handleCargaChange('fraccionArancelaria', e.target.value.replace(/\D/g, ''))}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                      placeholder="84713010" maxLength={10} />
                    <p className="text-xs text-slate-400">8 dígitos del sistema armonizado</p>
                  </div>
                </div>
                {/* Material peligroso */}
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input type="checkbox" checked={materialPeligroso} onChange={e => setMaterialPeligroso(e.target.checked)}
                      className="w-4 h-4 rounded border-red-300 text-red-600 focus:ring-red-400" />
                    <div>
                      <span className="font-bold text-red-800 text-sm">Material Peligroso</span>
                      <p className="text-xs text-red-600 mt-0.5">Marca esta casilla si la carga está clasificada como material peligroso según la NOM-002-SCT/2011.</p>
                    </div>
                  </label>
                  {materialPeligroso && (
                    <div className="mt-3 space-y-1.5">
                      <label className="text-xs font-bold text-red-700 uppercase tracking-wider">Clave Material Peligroso (NOM-002-SCT)</label>
                      <input type="text" value={carga.cveMaterialPeligroso ?? ''} onChange={e => handleCargaChange('cveMaterialPeligroso', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-red-300 outline-none focus:ring-2 focus:ring-red-400 text-sm"
                        placeholder="UN1203 (Gasolina)" />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* DÍAS LIBRES */}
          <div className="p-5 bg-amber-50 rounded-xl border border-amber-200">
            <h4 className="font-bold text-amber-800 flex items-center gap-2 mb-2">
              <Calendar className="w-4 h-4" /> Vencimiento Días Libres (Puerto) *
            </h4>
            <p className="text-xs text-amber-700 mb-3">Fecha límite antes de que el puerto genere cargos por almacenaje. Crítico para calcular ahorros.</p>
            <input required type="date" value={fechaVencimiento} onChange={e => setFechaVencimiento(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-amber-300 bg-white outline-none focus:ring-2 focus:ring-amber-400 text-sm font-medium text-slate-700" />
          </div>

          {/* OPERACIÓN INTERNACIONAL */}
          <div className="p-5 bg-blue-50 rounded-xl border border-blue-200">
            <label className="flex items-center gap-3 cursor-pointer select-none mb-2">
              <input type="checkbox" checked={transpInternac} onChange={e => setTranspInternac(e.target.checked)}
                className="w-4 h-4 rounded border-blue-300 text-blue-600 focus:ring-blue-400" />
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-600" />
                <span className="font-bold text-blue-800 text-sm">Operación Internacional (Importación / Exportación)</span>
              </div>
            </label>
            {transpInternac && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3 pt-3 border-t border-blue-200">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-blue-700 uppercase tracking-wider">Entrada o Salida de Mercancía</label>
                  <div className="flex gap-2">
                    {(['Entrada', 'Salida'] as const).map(v => (
                      <button key={v} type="button"
                        onClick={() => setEntradaSalida(v)}
                        className={`flex-1 py-2.5 text-sm font-bold rounded-lg border transition-all ${entradaSalida === v ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-blue-700 border-blue-200 hover:bg-blue-50'}`}>
                        {v === 'Entrada' ? '🚢 Entrada (Importación)' : '📦 Salida (Exportación)'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-blue-700 uppercase tracking-wider">País Origen / Destino</label>
                  <select value={paisOrigen} onChange={e => setPaisOrigen(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-blue-200 outline-none focus:ring-2 focus:ring-blue-400 text-sm bg-white">
                    <option value="">— Selecciona el país —</option>
                    {Object.entries(PAISES_SAT).filter(([k]) => k !== 'MEX').map(([clave, nombre]) => (
                      <option key={clave} value={clave}>{clave} — {nombre}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* CITA DE TERMINAL */}
          <div className="p-5 bg-purple-50 rounded-xl border border-purple-200">
            <h4 className="font-bold text-purple-800 flex items-center gap-2 mb-2">
              <CalendarClock className="w-4 h-4" /> Cita de Retiro en Terminal
              <span className="ml-auto text-[10px] font-bold bg-purple-100 text-purple-600 px-2 py-0.5 rounded-full uppercase tracking-wide">Opcional</span>
            </h4>
            <p className="text-xs text-purple-700 mb-4">Si ya cuentas con la cita asignada por la naviera, regístrala para que MORF coordine el despacho.</p>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Fecha y Hora de Cita</label>
                <input type="datetime-local" value={fechaHoraCita} onChange={e => setFechaHoraCita(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-purple-300 bg-white outline-none focus:ring-2 focus:ring-purple-400 text-sm font-medium text-slate-700" />
              </div>
              <FilePicker label="Comprobante de Cita" hint="PDF/imagen oficial de la terminal con los datos de tu cita de retiro."
                color="amber" accept=".pdf,.jpg,.jpeg,.png"
                file={comprobanteFile} existingName={initialData?.comprobanteFileName} existingUrl={initialData?.comprobanteCitaUrl}
                onSelect={setComprobanteFile} uploading={uploadingComprobante} />
            </div>
          </div>

          {/* DOCUMENTOS */}
          <div>
            <h4 className="font-bold text-slate-700 flex items-center gap-2 mb-3 text-sm uppercase tracking-wider">
              <Paperclip className="w-4 h-4 text-slate-400" /> Documentos adjuntos
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FilePicker label="Factura Comercial / Packing List"
                hint="Adjunta el documento comercial para el timbrado junto con la Carta Porte."
                color="teal" accept=".pdf,.xml,.xlsx,.xls,.jpg,.png"
                file={facturaFile} existingName={initialData?.facturaFileName} existingUrl={initialData?.facturaUrl}
                onSelect={setFacturaFile} uploading={uploadingFactura} />
              <FilePicker label="Maniobras de Retiro en Terminal"
                hint="Instrucciones de la naviera: pin de retiro, accesos y requisitos especiales."
                color="indigo" accept=".pdf,.jpg,.png,.doc,.docx"
                file={maniobrasFile} existingName={initialData?.maniobrasFileName} existingUrl={initialData?.maniobrasUrl}
                onSelect={setManiobrasFile} uploading={uploadingManiobras} />
            </div>
            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
              <Truck className="w-3 h-3" /> El operador necesita el documento de maniobras para coordinar el ingreso a terminal.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
            {isEdit && (
              <button type="button" onClick={() => onSuccess()}
                className="py-3 px-6 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors text-sm">
                Cancelar
              </button>
            )}
            <button disabled={isSubmitting || isUploading} type="submit"
              className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold py-3.5 px-8 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-70">
              {isSubmitting || isUploading ? (
                <><Loader2 className="w-5 h-5 animate-spin" />
                  {isUploading ? 'Subiendo archivos...' : 'Procesando...'}</>
              ) : (
                <><FileCheck className="w-5 h-5" />
                  {isEdit ? 'Guardar cambios' : (fechaHoraCita ? 'Confirmar Instrucciones y Cita' : 'Confirmar Instrucciones de Embarque')}</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
