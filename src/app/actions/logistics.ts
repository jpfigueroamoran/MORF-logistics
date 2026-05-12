"use server";

import { Resend } from 'resend';
import { createNotionLead } from '@/lib/services/notionCRM';

// Resend para emails transaccionales
const resend = new Resend(process.env.RESEND_API_KEY || 're_mock_key');

/**
 * Server Action: Procesa un lead completo.
 * Pipeline secuencial con try/catch independientes:
 * 1. Firebase (ya ejecutado en el cliente)
 * 2. Resend (correo de confirmación)
 * 3. Notion CRM (registro en board)
 * 
 * Cada paso falla de forma aislada sin bloquear los demás.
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
 * Se invoca desde LogisticsCalculator después de capturar el lead.
 * 
 * Secuencia: Email → Notion CRM → Log
 * WhatsApp se maneja por el bot independiente (whatsapp-bot.mjs)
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
  configSCT?: string;       // "sencillo" | "full"
  tipoCarga?: string;       // "general" | "peligrosa" | "refrigerada" | "sobredimensionada"
  seguro?: string;           // "basico" | "premium" | "cobertura_total"
  maniobras?: string;        // "incluida" | "carga_descarga" | "crossdock"
  precioEstimado?: number;   // Precio total calculado
  distanciaKm?: number;      // KM de la ruta
}) {
  const errors: string[] = [];
  let notionPageId: string | undefined;

  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║  🚛 MORF Pipeline - Nuevo Lead                  ║');
  console.log(`║  ${data.nombre} (${data.empresa})`.padEnd(51) + '║');
  console.log('╚══════════════════════════════════════════════════╝\n');

  // ═══════════════════════════════════════════
  // PASO 1: EMAIL DE CONFIRMACIÓN (Resend)
  // ═══════════════════════════════════════════
  console.log('📧 Paso 1/3: Email de confirmación...');
  try {
    const configLabel = data.configSCT === 'full'
      ? 'Tractocamión Full (Doble Articulado)'
      : 'Tractocamión Sencillo';

    await sendLeadEmail({
      email: data.email,
      empresa: data.empresa,
      origen: `${data.puerto} - ${data.terminal}`,
      destino: data.destino,
      configuracion: configLabel
    });
    console.log('   ✅ Email enviado');
  } catch (err: any) {
    const msg = `Email: ${err?.message || 'Error'}`;
    errors.push(msg);
    console.error(`   ❌ ${msg}`);
  }

  // ═══════════════════════════════════════════
  // PASO 2: CRM NOTION (Registro del lead)
  // ═══════════════════════════════════════════
  console.log('📋 Paso 2/3: Registrando en Notion CRM...');
  try {
    const configLabel = data.configSCT === 'full'
      ? 'Tractocamión Full (Doble Articulado)'
      : 'Tractocamión Sencillo';

    const formatMXN = (n: number) => new Intl.NumberFormat('es-MX', {
      style: 'currency', currency: 'MXN', maximumFractionDigits: 0
    }).format(n);

    const notionResult = await createNotionLead({
      nombre: data.nombre,
      empresa: data.empresa,
      email: data.email,
      telefono: data.telefono,
      puerto: data.puerto,
      destino: data.destino,
      configuracion: configLabel,
      distancia_km: data.distanciaKm || 0,
      precioEstimado: data.precioEstimado ? formatMXN(data.precioEstimado) : 'Pendiente',
      precioPromedio: data.precioEstimado || 0,
      tipoCarga: data.tipoCarga,
      seguro: data.seguro,
      maniobras: data.maniobras
    });

    if (notionResult.success) {
      notionPageId = notionResult.pageId;
      console.log(`   ✅ Lead registrado en Notion (${notionResult.pageId})`);
    } else {
      console.warn(`   ⚠️ Notion: ${notionResult.error}`);
    }
  } catch (err: any) {
    const msg = `Notion: ${err?.message || 'Error'}`;
    errors.push(msg);
    console.error(`   ❌ ${msg}`);
  }

  // ═══════════════════════════════════════════
  // PASO 3: LOG Y RESULTADO
  // ═══════════════════════════════════════════
  console.log('📲 Paso 3/3: WhatsApp (bot independiente)...');
  console.log('   ℹ️ El bot de WhatsApp procesa mensajes de forma autónoma.');

  const success = errors.length === 0;
  console.log(`\n✅ Pipeline completado: ${success ? 'SIN ERRORES' : `${errors.length} advertencia(s)`}\n`);

  return {
    success,
    cotizacion: data.precioEstimado ? {
      precio: new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(data.precioEstimado),
      distancia: data.distanciaKm || 0,
      configuracion: data.configSCT || 'sencillo'
    } : null,
    notionRegistered: !!notionPageId,
    notionPageId,
    whatsappSent: false, // Bot independiente
    errors
  };
}
