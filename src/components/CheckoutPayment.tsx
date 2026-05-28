"use client";

import React, { useState } from 'react';
import { CreditCard, Building, Lock, CheckCircle2, Loader2, ArrowLeft } from 'lucide-react';

interface CheckoutPaymentProps {
  amount: number;
  onSuccess: (method: string, reference: string) => void;
  onCancel: () => void;
}

export default function CheckoutPayment({ amount, onSuccess, onCancel }: CheckoutPaymentProps) {
  const [method, setMethod] = useState<'tarjeta' | 'spei'>('tarjeta');
  const [isProcessing, setIsProcessing] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');

  const formatMXN = (n: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n);

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      onSuccess(method, `REF-${Math.floor(Math.random() * 100000000)}`);
    }, 2500); // Simulando conexión con pasarela
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl overflow-hidden max-w-md mx-auto border border-slate-100 animate-in fade-in zoom-in-95 duration-500">
      <div className="bg-slate-900 p-6 text-white text-center relative">
        <button onClick={onCancel} className="absolute left-4 top-4 text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <Lock className="w-8 h-8 text-teal-400 mx-auto mb-3" />
        <h2 className="text-xl font-bold font-montserrat tracking-tight mb-1">Pago Seguro</h2>
        <p className="text-slate-400 text-sm">Protegido por cifrado SSL de 256-bits</p>
      </div>

      <div className="p-6">
        <div className="flex justify-between items-center mb-6 pb-6 border-b border-slate-100">
          <span className="text-slate-500 font-medium">Total a pagar</span>
          <span className="text-2xl font-bold text-slate-900">{formatMXN(amount)} MXN</span>
        </div>

        <div className="flex gap-2 mb-6">
          <button
            type="button"
            onClick={() => setMethod('tarjeta')}
            className={`flex-1 flex flex-col items-center justify-center gap-2 py-4 rounded-xl border-2 transition-all ${
              method === 'tarjeta' ? 'border-purple-600 bg-purple-50 text-purple-700' : 'border-slate-200 text-slate-500 hover:bg-slate-50'
            }`}
          >
            <CreditCard className="w-6 h-6" />
            <span className="text-sm font-semibold">Tarjeta</span>
          </button>
          <button
            type="button"
            onClick={() => setMethod('spei')}
            className={`flex-1 flex flex-col items-center justify-center gap-2 py-4 rounded-xl border-2 transition-all ${
              method === 'spei' ? 'border-teal-600 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-500 hover:bg-slate-50'
            }`}
          >
            <Building className="w-6 h-6" />
            <span className="text-sm font-semibold">SPEI</span>
          </button>
        </div>

        <form onSubmit={handlePay} className="space-y-4">
          {method === 'tarjeta' && (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">Número de Tarjeta</label>
                <div className="relative">
                  <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    maxLength={19}
                    placeholder="0000 0000 0000 0000"
                    value={cardNumber}
                    onChange={e => setCardNumber(e.target.value)}
                    className="w-full pl-9 pr-3 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">Vencimiento</label>
                  <input
                    type="text"
                    required
                    placeholder="MM/AA"
                    maxLength={5}
                    value={expiry}
                    onChange={e => setExpiry(e.target.value)}
                    className="w-full px-3 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">CVC</label>
                  <input
                    type="text"
                    required
                    placeholder="123"
                    maxLength={4}
                    value={cvc}
                    onChange={e => setCvc(e.target.value)}
                    className="w-full px-3 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {method === 'spei' && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-center animate-in fade-in slide-in-from-bottom-2">
              <Building className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-600 mb-1">Tu CLABE interbancaria única se generará al procesar la solicitud.</p>
              <p className="text-xs text-slate-400">El pago se reflejará casi inmediatamente.</p>
            </div>
          )}

          <button
            type="submit"
            disabled={isProcessing}
            className="w-full bg-slate-900 hover:bg-black text-white font-bold py-4 rounded-xl transition-all flex items-center justify-center gap-2 mt-6 disabled:opacity-70 disabled:cursor-wait"
          >
            {isProcessing ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Procesando pago...</>
            ) : (
              <><Lock className="w-4 h-4" /> Pagar {formatMXN(amount)}</>
            )}
          </button>
        </form>
      </div>
      <div className="bg-slate-50 p-4 text-center border-t border-slate-100">
        <p className="text-xs text-slate-400 flex items-center justify-center gap-1">
          <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Transacción segura procesada localmente.
        </p>
      </div>
    </div>
  );
}
