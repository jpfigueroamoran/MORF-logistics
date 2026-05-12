"use server";

import { Resend } from 'resend';
import { processNewLead } from '@/lib/services/automationService';

// Inicializamos Resend con la variable de entorno
const resend = new Resend(process.env.RESEND_API_KEY || 're_mock_key');

/**
 * Server Action: Procesa un lead completo.
 * 1. Envía correo de confirmación vía Resend
 * 2. Dispara el pipeline de automatización completo (Ruta → Precio → CRM → IA → WhatsApp)
 */
export async function sendLeadEmail(data: {
  email: string;
  empresa: string;
  origen: string;
  destino: string;
  configuracion: string;
}) {
  try {
    console.log("📧 Enviando correo B2B vía Resend a:", data.email);
    
    const { data: resendData, error } = await resend.emails.send({
      from: 'Operaciones MORF <onboarding@resend.dev>',
      to: data.email,
      subject: `Recepción de Solicitud Terrestre: ${data.origen} → ${data.destino}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
          <div style="background: linear-gradient(135deg, #7C3AED, #6D28D9); padding: 30px; border-radius: 12px 12px 0 0;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px;">MORF Logistics</h1>
            <p style="color: #e2d5f8; margin: 5px 0 0 0; font-size: 14px;">Torre de Control Predictiva</p>
          </div>
          <div style="padding: 30px; background: #f8fafc; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
            <h2 style="color: #1e293b; margin-top: 0;">Hola ${data.empresa},</h2>
            <p style="color: #475569; line-height: 1.6;">Hemos recibido tu solicitud logística y nuestro sistema ya está evaluando la mejor configuración de equipo para tu carga.</p>
            <div style="background-color: #ffffff; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #e2e8f0;">
              <p style="margin: 5px 0;"><strong>Ruta:</strong> ${data.origen} → ${data.destino}</p>
              <p style="margin: 5px 0;"><strong>Configuración SCT:</strong> ${data.configuracion}</p>
            </div>
            <p style="color: #475569; line-height: 1.6;">Un estratega operativo de MORF te contactará por <strong>WhatsApp</strong> en los próximos minutos con disponibilidad de equipo y tarifa.</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #94a3b8;">Este es un mensaje automático de la Torre de Control de MORF Logistics.</p>
          </div>
        </div>
      `
    });

    if (error) {
      console.error("❌ Resend Error:", error);
    } else {
      console.log("✅ Correo enviado exitosamente");
    }
    
    return { success: true, data: resendData };
  } catch (err) {
    console.error("❌ Server Action Error (Email):", err);
    return { success: false };
  }
}

/**
 * Server Action: Pipeline completo de automatización.
 * Se invoca desde el LogisticsCalculator después de capturar el lead.
 */
export async function processLeadAutomation(data: {
  nombre: string;
  empresa: string;
  email: string;
  telefono: string;
  puerto: string;
  terminal: string;
  destino: string;
  tipoContenedor: string;
  pesoTon: number;
}) {
  try {
    console.log("🚀 Iniciando Pipeline de Automatización MORF...");
    
    const result = await processNewLead({
      nombre: data.nombre,
      empresa: data.empresa,
      email: data.email,
      telefono: data.telefono,
      puerto: data.puerto,
      terminal: data.terminal,
      destino: data.destino,
      tipoContenedor: data.tipoContenedor,
      pesoTon: data.pesoTon
    });

    return {
      success: result.success,
      cotizacion: result.pipeline.cotizacion ? {
        precio: result.pipeline.cotizacion.precio_display,
        distancia: result.pipeline.cotizacion.distancia_km,
        configuracion: result.pipeline.cotizacion.configuracion
      } : null,
      notionRegistered: result.pipeline.notion?.success || false,
      whatsappSent: result.pipeline.whatsapp?.success || false,
      errors: result.errors
    };
  } catch (err: any) {
    console.error("❌ Server Action Error (Automation):", err);
    return { success: false, errors: [err?.message || 'Error desconocido'] };
  }
}
