"use server";

import * as admin from 'firebase-admin';
import { Resend } from 'resend';
import crypto from 'crypto';

// Inicialización de Firebase Admin
if (!admin.apps.length) {
  try {
    admin.initializeApp({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    });
  } catch (error) {
    console.error('❌ Error al inicializar Firebase Admin en Onboarding:', error);
  }
}

const db = admin.firestore();
const auth = admin.auth();
const resend = new Resend(process.env.RESEND_API_KEY || 're_mock_key');

// ═══════════════════════════════════════════
// INTERFACES
// ═══════════════════════════════════════════
export interface LeadOnboardingData {
  nombre: string;
  empresa: string;
  email: string;
  telefono: string;
  origen: string;       // Ej. Lázaro Cárdenas
  destino: string;      // Ej. Querétaro
  configuracion: string;// Ej. Full
  pesoTon: number;
  tipoContenedor?: string;
}

/**
 * Genera una contraseña segura y aleatoria
 */
function generateTemporaryPassword(): string {
  const randomPart = crypto.randomBytes(4).toString('hex'); // 8 caracteres hexadecimales
  return `Morf2026!+${randomPart}`;
}

// ═══════════════════════════════════════════
// ONBOARDING "LLAVES EN MANO" B2B
// ═══════════════════════════════════════════

export async function provisionNewClient(leadData: LeadOnboardingData): Promise<{ success: boolean; message?: string; error?: string; isNewUser: boolean }> {
  try {
    let uid: string;
    let isNewUser = false;
    let tempPassword = '';

    // 1. Verificación de Usuario Existente
    try {
      const existingUser = await auth.getUserByEmail(leadData.email);
      uid = existingUser.uid;
      console.log(`ℹ️ Usuario ya existe en Auth: ${uid}`);
    } catch (error: any) {
      if (error.code === 'auth/user-not-found') {
        // Usuario Nuevo
        isNewUser = true;
        tempPassword = generateTemporaryPassword();
        
        // Crear usuario en Firebase Auth
        const newUser = await auth.createUser({
          email: leadData.email,
          password: tempPassword,
          displayName: leadData.nombre,
        });
        uid = newUser.uid;
        console.log(`✅ Nuevo usuario creado en Auth: ${uid}`);

        // 2. Asignación de Rol y Perfil en Firestore
        await db.collection('usuarios').doc(uid).set({
          nombre: leadData.nombre,
          empresa: leadData.empresa,
          email: leadData.email,
          telefono: leadData.telefono,
          role: 'cliente',
          createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        console.log(`✅ Perfil de usuario creado con rol 'cliente'`);
      } else {
        // Error diferente, lanzar para que lo atrape el catch principal
        throw error;
      }
    }

    // 3. Apertura del Primer Viaje Operativo
    const viajeData = {
      clienteId: uid,
      empresa: leadData.empresa,
      origen: leadData.origen,
      destino: leadData.destino,
      tipo: leadData.configuracion.toLowerCase().includes('full') ? 'Full' : 'Sencillo',
      peso: leadData.pesoTon,
      contenedor: leadData.tipoContenedor || 'Pendiente de asignación',
      estatus: 'En asignación de unidad',
      progreso: 0,
      eta: 'Por confirmar',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    const newViajeRef = await db.collection('viajes').add(viajeData);
    console.log(`✅ Primer Viaje Creado: ${newViajeRef.id}`);

    // 4. Despacho de Accesos (Email via Resend)
    const dashboardUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://morf-logistics.vercel.app/login';
    let emailSubject = '';
    let emailHtml = '';

    if (isNewUser) {
      emailSubject = 'Tus accesos a la Torre de Control MORF';
      emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
          <div style="background: linear-gradient(135deg, #7C3AED, #6D28D9); padding: 30px; border-radius: 12px 12px 0 0;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px;">MORF Logistics</h1>
          </div>
          <div style="padding: 30px; background: #f8fafc; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
            <h2 style="color: #1e293b; margin-top: 0;">Hola ${leadData.nombre}, bienvenido a la Torre de Control.</h2>
            <p style="color: #475569; line-height: 1.6;">Hemos registrado tu carga de <strong>${leadData.origen}</strong> a <strong>${leadData.destino}</strong> y nuestro equipo ya está asignando la unidad.</p>
            <div style="background-color: #ffffff; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #e2e8f0;">
              <p style="margin: 0 0 10px 0; font-weight: bold; color: #7C3AED;">Tus Accesos B2B:</p>
              <p style="margin: 5px 0;"><strong>Dashboard:</strong> <a href="${dashboardUrl}">${dashboardUrl}</a></p>
              <p style="margin: 5px 0;"><strong>Usuario:</strong> ${leadData.email}</p>
              <p style="margin: 5px 0;"><strong>Contraseña Temporal:</strong> <code style="background:#e2e8f0; padding:2px 6px; border-radius:4px;">${tempPassword}</code></p>
            </div>
            <p style="color: #475569; line-height: 1.6;">Ingresa ahora para monitorear el estatus de tu contenedor y descargar la Carta Porte cuando sea generada. Por seguridad, te recomendamos cambiar la contraseña al ingresar.</p>
          </div>
        </div>
      `;
    } else {
      emailSubject = `Nuevo Viaje Registrado: ${leadData.origen} → ${leadData.destino}`;
      emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
          <div style="background: linear-gradient(135deg, #7C3AED, #6D28D9); padding: 30px; border-radius: 12px 12px 0 0;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px;">MORF Logistics</h1>
          </div>
          <div style="padding: 30px; background: #f8fafc; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
            <h2 style="color: #1e293b; margin-top: 0;">Hola ${leadData.nombre}, nuevo viaje confirmado.</h2>
            <p style="color: #475569; line-height: 1.6;">Hemos registrado una nueva ruta operativa de <strong>${leadData.origen}</strong> a <strong>${leadData.destino}</strong>.</p>
            <p style="color: #475569; line-height: 1.6;">El estatus actual es "En asignación de unidad". Puedes monitorearlo directamente desde tu <a href="${dashboardUrl}">Torre de Control</a>.</p>
          </div>
        </div>
      `;
    }

    const resendResponse = await resend.emails.send({
      from: 'Operaciones MORF <onboarding@resend.dev>',
      to: leadData.email,
      subject: emailSubject,
      html: emailHtml
    });

    if (resendResponse.error) {
      console.error("❌ Resend Error:", resendResponse.error);
      // No frenamos la ejecución, el cliente ya está creado en la DB
    } else {
      console.log(`✅ Correo de onboarding enviado a ${leadData.email}`);
    }

    return { 
      success: true, 
      message: isNewUser ? 'Cliente creado y viaje aprovisionado' : 'Viaje inyectado a cliente existente',
      isNewUser 
    };

  } catch (error: any) {
    console.error('❌ Error crítico en provisionNewClient:', error);
    return { success: false, error: error.message || 'Error desconocido', isNewUser: false };
  }
}
