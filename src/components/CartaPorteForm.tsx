"use client";

import React, { useState, useRef } from 'react';
import { submitCartaPorteData, CartaPorteData } from '@/app/actions/cartaPorte';
import { Loader2, FileCheck, Building, MapPin, Package, Calendar, Paperclip, X } from 'lucide-react';

interface CartaPorteFormProps {
  viajeId: string;
  onSuccess: () => void;
}

export default function CartaPorteForm({ viajeId, onSuccess }: CartaPorteFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const data: CartaPorteData = {
      origen: { razonSocial: origenRS, rfc: origenRFC, cp: origenCP },
      destino: { razonSocial: destinoRS, rfc: destinoRFC, cp: destinoCP },
      carga: {
        descripcion,
        pesoBruto: parseFloat(peso),
        valorDeclarado: parseFloat(valor),
      },
      fechaVencimientoDiasLibres: fechaVencimiento,
      facturaFileName: selectedFile?.name,
    };

    const result = await submitCartaPorteData(viajeId, data);
    setIsSubmitting(false);

    if (result.success) {
      onSuccess();
    } else {
      setError(result.error || 'Ocurrió un error inesperado al guardar los datos.');
    }
  };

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
              Proporciona los datos fiscales de tu carga para que generemos el complemento Carta Porte exigido por el SAT.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-medium">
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

          {/* DÍAS LIBRES + FACTURA */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Fecha Vencimiento Días Libres */}
            <div className="p-5 bg-amber-50 rounded-xl border border-amber-200">
              <h4 className="font-bold text-amber-800 flex items-center gap-2 mb-3">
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

            {/* Factura / Packing List */}
            <div className="p-5 bg-teal-50 rounded-xl border border-teal-200">
              <h4 className="font-bold text-teal-800 flex items-center gap-2 mb-3">
                <Paperclip className="w-4 h-4" /> Factura Comercial / Packing List
              </h4>
              <p className="text-xs text-teal-700 mb-3">
                Adjunta el documento comercial para que el transportista pueda timbrarlo junto con la Carta Porte.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.xml,.xlsx,.xls,.jpg,.png"
                onChange={handleFileChange}
                className="hidden"
              />
              {selectedFile ? (
                <div className="flex items-center gap-3 bg-white border border-teal-300 rounded-lg px-4 py-2.5">
                  <Paperclip className="w-4 h-4 text-teal-600 shrink-0" />
                  <span className="text-sm text-slate-700 font-medium truncate flex-1">{selectedFile.name}</span>
                  <button
                    type="button"
                    onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                    className="text-slate-400 hover:text-red-500 transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-teal-300 hover:border-teal-500 bg-white hover:bg-teal-50 text-teal-700 font-semibold text-sm py-2.5 px-4 rounded-lg transition-all"
                >
                  <Paperclip className="w-4 h-4" /> Seleccionar archivo
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <button
              disabled={isSubmitting}
              type="submit"
              className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold py-3.5 px-8 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 w-full md:w-auto disabled:opacity-70"
            >
              {isSubmitting ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> Procesando Datos...</>
              ) : (
                <><FileCheck className="w-5 h-5" /> Confirmar Instrucciones de Embarque</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
