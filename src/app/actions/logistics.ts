"use server";

import { Resend } from 'resend';

// Inicializamos Resend con la variable de entorno
const resend = new Resend(process.env.RESEND_API_KEY || 're_mock_key');

export async function sendLeadEmail(data: {
  email: string;
  empresa: string;
  origen: string;
  destino: string;
  configuracion: string;
}) {
  try {
    console.log("Enviando correo B2B vía Resend a:", data.email);
    
    const { data: resendData, error } = await resend.emails.send({
      // Usamos el dominio de pruebas de Resend por defecto hasta que configuren su DNS
      from: 'Operaciones MORF <onboarding@resend.dev>',
      to: data.email,
      subject: `Recepción de Solicitud Terrestre: ${data.origen} - ${data.destino}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-w: 600px; margin: 0 auto; color: #333;">
          <h1 style="color: #7C3AED;">Hola ${data.empresa},</h1>
          <p>Hemos recibido tu solicitud logística exitosamente.</p>
          <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Ruta:</strong> ${data.origen} &rarr; ${data.destino}</p>
            <p><strong>Configuración SCT Recomendada:</strong> ${data.configuracion}</p>
          </div>
          <p>Un estratega operativo de MORF te contactará en menos de 10 minutos con disponibilidad de equipo y tarifa.</p>
          <br/>
          <p style="font-size: 12px; color: #64748b;">Este es un mensaje automático de la Torre de Control de MORF Logistics.</p>
        </div>
      `
    });

    if (error) {
      console.error("Resend Error:", error);
      return { success: false, error };
    }
    
    return { success: true, data: resendData };
  } catch (err) {
    console.error("Server Action Error:", err);
    return { success: false };
  }
}
