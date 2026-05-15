"use client";

import React from 'react';
import { LifeBuoy, MessageCircle, Mail, Phone, Clock } from 'lucide-react';

const WA_NUMBER = '5213221234567'; // reemplaza con número real de soporte MORF

export default function SupportPage() {
  return (
    <div className="p-4 sm:p-8">
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-2">
        <LifeBuoy className="w-6 h-6 text-purple-600" />
        <h2 className="text-2xl font-bold text-slate-900">Soporte MORF</h2>
      </div>

      <p className="text-slate-500 text-sm leading-relaxed">
        Nuestro equipo de operaciones está disponible para resolver cualquier duda sobre tus embarques,
        documentación o seguimiento en tiempo real.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* WhatsApp */}
        <a
          href={`https://wa.me/${WA_NUMBER}?text=Hola%2C%20necesito%20soporte%20con%20mi%20embarque`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-start gap-4 p-5 bg-emerald-50 border border-emerald-200 rounded-2xl hover:bg-emerald-100 transition-colors group"
        >
          <div className="p-2.5 bg-emerald-500 rounded-xl text-white shrink-0 group-hover:bg-emerald-600 transition-colors">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="font-semibold text-slate-900">WhatsApp</p>
            <p className="text-sm text-slate-500 mt-0.5">Respuesta en minutos</p>
            <p className="text-xs text-emerald-600 font-medium mt-1.5">Iniciar chat →</p>
          </div>
        </a>

        {/* Email */}
        <a
          href="mailto:operaciones@morflogistics.com"
          className="flex items-start gap-4 p-5 bg-purple-50 border border-purple-200 rounded-2xl hover:bg-purple-100 transition-colors group"
        >
          <div className="p-2.5 bg-purple-600 rounded-xl text-white shrink-0 group-hover:bg-purple-700 transition-colors">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <p className="font-semibold text-slate-900">Correo</p>
            <p className="text-sm text-slate-500 mt-0.5">operaciones@morflogistics.com</p>
            <p className="text-xs text-purple-600 font-medium mt-1.5">Enviar email →</p>
          </div>
        </a>

        {/* Teléfono */}
        <a
          href="tel:+523221234567"
          className="flex items-start gap-4 p-5 bg-blue-50 border border-blue-200 rounded-2xl hover:bg-blue-100 transition-colors group"
        >
          <div className="p-2.5 bg-blue-600 rounded-xl text-white shrink-0 group-hover:bg-blue-700 transition-colors">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <p className="font-semibold text-slate-900">Teléfono</p>
            <p className="text-sm text-slate-500 mt-0.5">+52 322 123 4567</p>
            <p className="text-xs text-blue-600 font-medium mt-1.5">Llamar →</p>
          </div>
        </a>

        {/* Horario */}
        <div className="flex items-start gap-4 p-5 bg-slate-50 border border-slate-200 rounded-2xl">
          <div className="p-2.5 bg-slate-200 rounded-xl text-slate-600 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="font-semibold text-slate-900">Horario de atención</p>
            <p className="text-sm text-slate-500 mt-0.5">Lun – Vie: 7:00 – 20:00 h</p>
            <p className="text-sm text-slate-500">Sáb: 8:00 – 14:00 h</p>
          </div>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
        <strong>Urgencias 24/7:</strong> Para incidentes en tránsito fuera de horario, escríbenos por WhatsApp.
        Nuestro agente digital responderá de inmediato.
      </div>
    </div>
    </div>
  );
}
