"use client";

import { useState } from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';

interface ToastProps {
  message: string;
  type: 'success' | 'error';
  onDismiss: () => void;
}

export function Toast({ message, type, onDismiss }: ToastProps) {
  return (
    <div className={`fixed top-6 right-6 z-[100] animate-in slide-in-from-right-8 fade-in duration-300 max-w-sm w-full shadow-2xl rounded-2xl border flex items-start gap-3 p-4 ${
      type === 'success'
        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
        : 'bg-red-50 border-red-200 text-red-800'
    }`}>
      {type === 'success'
        ? <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0 text-emerald-600" />
        : <XCircle className="w-5 h-5 mt-0.5 shrink-0 text-red-600" />
      }
      <p className="text-sm flex-1 leading-relaxed">{message}</p>
      <button onClick={onDismiss} className="shrink-0 opacity-50 hover:opacity-100 transition-opacity mt-0.5">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function useToast() {
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  return {
    toast,
    showToast,
    dismissToast: () => setToast(null),
  };
}
