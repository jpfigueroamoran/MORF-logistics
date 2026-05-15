"use client";

import { useState, useRef } from 'react';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';
import { submitCartaPorteData, type CartaPorteData } from '@/app/actions/cartaPorte';
import {
  Loader2, FileCheck, Building, MapPin, Package, Calendar,
  Paperclip, X, Upload, Truck, AlertCircle, CalendarClock,
} from 'lucide-react';

interface CartaPorteFormProps {
  viajeId: string;
  onSuccess: () => void;
}

async function uploadFile(
  file: File,
  viajeId: string,
  type: 'factura' | 'maniobras' | 'comprobante'
): Promise<string> {
  const ext = file.name.split('.').pop() ?? 'bin';
  const path = `viajes/${viajeId}/${type}/${Date.now()}.${ext}`;
  const fileRef = storageRef(storage, path);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}

interface FilePickerProps {
  label: string;
  hint: string;
  color: 'teal' | 'indigo' | 'amber';
  accept: string;
  file: File | null;
  onSelect: (f: File | null) => void;
  uploading: boolean;
}

function FilePicker({ label, hint, color, accept, file, onSelect, uploading }: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const colors =
    color === 'teal'
      ? { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-800', hint: 'text-teal-700', dashed: 'border-teal-300 hover:border-teal-500 text-teal-700 hover:bg-teal-50', icon: 'text-teal-600', badge: 'border-teal-300' }
      : color === 'indigo'
      ? { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-800', hint: 'text-indigo-700', dashed: 'border-indigo-300 hover:border-indigo-500 text-indigo-700 hover:bg-indigo-50', icon: 'text-indigo-600', badge: 'border-indigo-300' }
      : { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800', hint: 'text-amber-700', dashed: 'border-amber-300 hover:border-amber-500 text-amber-700 hover:bg-amber-50', icon: 'text-amber-600', badge: 'border-amber-300' };

  return (
    <div className={`p-5 ${colors.bg} rounded-xl border ${colors.border}`}>
      <h4 className={`font-bold ${colors.text} flex items-center gap-2 mb-2`}>
        <Paperclip className="w-4 h-4" /> {label}
      </h4>
      <p className={`text-xs ${colors.hint} mb-3`}>{hint}</p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={e => onSelect(e.target.files?.[0] ?? null)}
        className="hidden"
      />
      {file ? (
        <div className={`flex items-center gap-3 bg-white border ${colors.badge} rounded-lg px-4 py-2.5`}>
          {uploading
            ? <Loader2 className={`w-4 h-4 ${colors.icon} shrink-0 animate-spin`} />
            : <Paperclip className={`w-4 h-4 ${colors.icon} shrink-0`} />}
          <span className="text-sm text-slate-700 font-medium truncate flex-1">{file.name}</span>
          {!uploading && (
            <button
              type="button"
              onClick={() => { onSelect(null); if (inputRef.current) inputRef.current.value = ''; }}
              className="text-slate-400 hover:text-red-500 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`w-full flex items-center justify-center gap-2 border-2 border-dashed ${colors.dashed} bg-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-all`}
        >
          <Upload className="w-4 h-4" /> Seleccionar archivo
        </button>
      )}
    </div>
  );
}

export default function CartaPorteForm({ viajeId, onSuccess }: CartaPorteFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingFactura, setUploadingFactura] = useState(false);
  const [uploadingManiobras, setUploadingManiobras] = useState(false);
  const [uploadingComprobante, setUploadingComprobante] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [facturaFile, setFacturaFile] = useState<File | null>(null);
  const [maniobrasFile, setManiobrasFile] = useState<File | null>(null);
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null);

  const [origenRS, setOrigenRS] = useState('');
  const [origenRFC, setOrigenRFC] = useState('');
  const [origenCP, setOrigenCP] = useState('');

  const [destinoRS, setDestinoRS] = useState('');
  const [destinoRFC, setDestinoRFC] = useState('');
  const [destinoCP, setDestinoCP] = useState('');

  const [descripcion, setDescripcion] = useState('');
  const [peso, setPeso] = useState('');
  const [valor, setValor] = useState('');
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [fechaHoraCita, setFechaHoraCita] = useState('');

  const handleSubmit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    let facturaUrl: string | undefined;
    let maniobrasUrl: string | undefined;
    let comprobanteCitaUrl: string | undefined;

    try {
      if (facturaFile) {
        setUploadingFactura(true);
        facturaUrl = await uploadFile(facturaFile, viajeId, 'factura');
        setUploadingFactura(false);
      }
      if (maniobrasFile) {
        setUploadingManiobras(true);
        maniobrasUrl = await uploadFile(maniobrasFile, viajeId, 'maniobras');
        setUploadingManiobras(false);
      }
      if (comprobanteFile) {
        setUploadingComprobante(true);
        comprobanteCitaUrl = await uploadFile(comprobanteFile, viajeId, 'comprobante');
        setUploadingComprobante(false);
      }
    } catch {
      setUploadingFactura(false);
      setUploadingManiobras(false);
      setUploadingComprobante(false);
      setError('Error al subir archivos. Verifica tu conexión e intenta de nuevo.');
      setIsSubmitting(false);
      return;
    }

    const data: CartaPorteData = {
      origen: { razonSocial: origenRS, rfc: origenRFC, cp: origenCP },
      destino: { razonSocial: destinoRS, rfc: destinoRFC, cp: destinoCP },
      carga: {
        descripcion,
        pesoBruto: parseFloat(peso),
        valorDeclarado: parseFloat(valor),
      },
      fechaVencimientoDiasLibres: fechaVencimiento,
      facturaUrl,
      facturaFileName: facturaFile?.name,
      maniobrasUrl,
      maniobrasFileName: maniobrasFile?.name,
      fechaHoraCita: fechaHoraCita || undefined,
      comprobanteCitaUrl,
      comprobanteFileName: comprobanteFile?.name,
    };

    const result = await submitCartaPorteData(viajeId, data);
    setIsSubmitting(false);

    if (result.success) {
      onSuccess();
    } else {
      setError(result.error || 'Ocurrió un error inesperado al guardar los datos.');
    }
  };

  const isUploading = uploadingFactura || uploadingManiobras || uploadingComprobante;

  return (
    <div className="bg-white rounded-2xl border border-purple-200 shadow-md overflow-hidden relative">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-teal-400" />

      <div className="p-6 md:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-purple-50 rounded-full flex items-center justify-center shrink-0">
            <FileCheck className="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h3 className="font-montserrat font-bold text-xl text-slate-900">
              Instrucciones de Embarque
            </h3>
            <p className="text-sm text-slate-500">
              Datos fiscales, documentos y cita de terminal para el complemento Carta Porte SAT.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">

          {/* ORIGEN / DESTINO */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4 p-5 bg-slate-50 rounded-xl border border-slate-100">
              <h4 className="font-bold text-slate-800 flex items-center gap-2">
                <Building className="w-4 h-4 text-slate-400" /> Datos del Remitente (Origen)
              </h4>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Razón Social</label>
                <input required type="text" value={origenRS} onChange={e => setOrigenRS(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                  placeholder="Ej. Comercializadora Alfa SA de CV" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">RFC</label>
                  <input required type="text" value={origenRFC} onChange={e => setOrigenRFC(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm uppercase"
                    placeholder="CALF010203A12" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">C.P. Origen</label>
                  <input required type="text" value={origenCP} onChange={e => setOrigenCP(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                    placeholder="28200" />
                </div>
              </div>
            </div>

            <div className="space-y-4 p-5 bg-slate-50 rounded-xl border border-slate-100">
              <h4 className="font-bold text-slate-800 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-purple-500" /> Datos del Destinatario
              </h4>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Razón Social</label>
                <input required type="text" value={destinoRS} onChange={e => setDestinoRS(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                  placeholder="Ej. Distribuidora Zeta SA de CV" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">RFC</label>
                  <input required type="text" value={destinoRFC} onChange={e => setDestinoRFC(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm uppercase"
                    placeholder="DZET990101B23" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">C.P. Destino</label>
                  <input required type="text" value={destinoCP} onChange={e => setDestinoCP(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                    placeholder="76000" />
                </div>
              </div>
            </div>
          </div>

          {/* MERCANCÍA */}
          <div className="p-5 bg-white rounded-xl border border-slate-200">
            <h4 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
              <Package className="w-4 h-4 text-slate-400" /> Detalles de la Mercancía
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-1 space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Descripción de la Carga</label>
                <input required type="text" value={descripcion} onChange={e => setDescripcion(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                  placeholder="Ej. Refacciones Automotrices" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Peso Bruto Real (Ton)</label>
                <div className="relative">
                  <input required type="number" step="0.1" value={peso} onChange={e => setPeso(e.target.value)}
                    className="w-full pl-4 pr-12 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                    placeholder="22.5" />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">TN</span>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Valor Declarado (MXN)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">$</span>
                  <input required type="number" value={valor} onChange={e => setValor(e.target.value)}
                    className="w-full pl-8 pr-4 py-2.5 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                    placeholder="1500000" />
                </div>
              </div>
            </div>
          </div>

          {/* DÍAS LIBRES */}
          <div className="p-5 bg-amber-50 rounded-xl border border-amber-200">
            <h4 className="font-bold text-amber-800 flex items-center gap-2 mb-2">
              <Calendar className="w-4 h-4" /> Vencimiento Días Libres (Puerto)
            </h4>
            <p className="text-xs text-amber-700 mb-3">
              Fecha límite antes de que el puerto genere cargos por almacenaje. Crítico para calcular ahorros.
            </p>
            <input
              required
              type="date"
              value={fechaVencimiento}
              onChange={e => setFechaVencimiento(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-amber-300 bg-white outline-none focus:ring-2 focus:ring-amber-400 text-sm font-medium text-slate-700"
            />
          </div>

          {/* CITA DE TERMINAL */}
          <div className="p-5 bg-purple-50 rounded-xl border border-purple-200">
            <h4 className="font-bold text-purple-800 flex items-center gap-2 mb-2">
              <CalendarClock className="w-4 h-4" /> Cita de Retiro en Terminal
              <span className="ml-auto text-[10px] font-bold bg-purple-100 text-purple-600 px-2 py-0.5 rounded-full uppercase tracking-wide">Agencia</span>
            </h4>
            <p className="text-xs text-purple-700 mb-4">
              Si ya cuentas con la cita de terminal asignada por la naviera, regístrala aquí para que MORF coordine el despacho.
            </p>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Fecha y Hora de Cita</label>
                <input
                  type="datetime-local"
                  value={fechaHoraCita}
                  onChange={e => setFechaHoraCita(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-purple-300 bg-white outline-none focus:ring-2 focus:ring-purple-400 text-sm font-medium text-slate-700"
                />
              </div>
              <FilePicker
                label="Comprobante de Cita (PDF / Imagen)"
                hint="Sube el documento oficial de la terminal con los datos de tu cita de retiro."
                color="amber"
                accept=".pdf,.jpg,.jpeg,.png"
                file={comprobanteFile}
                onSelect={setComprobanteFile}
                uploading={uploadingComprobante}
              />
            </div>
          </div>

          {/* DOCUMENTOS */}
          <div>
            <h4 className="font-bold text-slate-700 flex items-center gap-2 mb-3 text-sm uppercase tracking-wider">
              <Paperclip className="w-4 h-4 text-slate-400" /> Documentos adjuntos
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FilePicker
                label="Factura Comercial / Packing List"
                hint="Adjunta el documento comercial para que el transportista pueda timbrarlo junto con la Carta Porte."
                color="teal"
                accept=".pdf,.xml,.xlsx,.xls,.jpg,.png"
                file={facturaFile}
                onSelect={setFacturaFile}
                uploading={uploadingFactura}
              />
              <FilePicker
                label="Maniobras de Retiro en Terminal"
                hint="Instrucciones de la naviera o terminal para el retiro físico del contenedor: pin, accesos y requisitos especiales."
                color="indigo"
                accept=".pdf,.jpg,.png,.doc,.docx"
                file={maniobrasFile}
                onSelect={setManiobrasFile}
                uploading={uploadingManiobras}
              />
            </div>
            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
              <Truck className="w-3 h-3" /> El operador necesita el documento de maniobras para coordinar el ingreso a terminal.
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <button
              disabled={isSubmitting || isUploading}
              type="submit"
              className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold py-3.5 px-8 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 w-full md:w-auto disabled:opacity-70"
            >
              {isSubmitting || isUploading ? (
                <><Loader2 className="w-5 h-5 animate-spin" />
                  {isUploading ? 'Subiendo archivos...' : 'Procesando datos...'}</>
              ) : (
                <><FileCheck className="w-5 h-5" />
                  {fechaHoraCita ? 'Confirmar Instrucciones y Cita de Terminal' : 'Confirmar Instrucciones de Embarque'}</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
