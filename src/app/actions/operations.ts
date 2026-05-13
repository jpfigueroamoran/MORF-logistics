"use server";

import { admin, db } from '@/lib/firebaseAdmin';
import { cookies } from 'next/headers';
import { Resend } from 'resend';

// ═══════════════════════════════════════════
// TYPES & INTERFACES
// ═══════════════════════════════════════════
export type UserRole = 'cliente' | 'monitor' | 'admin';

export interface Viaje {
  id: string;
  clienteId: string;
  empresa?: string;
  origen: string;
  destino: string;
  contenedor: string;
  estatus: string;
  progreso: number;
  eta: string;
  tipo: 'Sencillo' | 'Full';
  alerta?: string | null;
  cartaPorteUrl?: string | null;
  cuentaEspejoUrl?: string | null;
  datosCartaPorte?: any;
  createdAt?: any;
}

// ═══════════════════════════════════════════
// CAPA DE ACCESO A DATOS (DAL)
// ═══════════════════════════════════════════

export async function getViajesActivos(userId: string, role: UserRole): Promise<{ success: boolean; data?: Viaje[]; error?: string }> {
  try {
    const viajesRef = db.collection('viajes');
    let snapshot;

    if (role === 'admin' || role === 'monitor') {
      snapshot = await viajesRef.where('estatus', '!=', 'Entregado').get();
    } else {
      snapshot = await viajesRef.where('clienteId', '==', userId).get();
    }

    const viajes: Viaje[] = [];
    snapshot.forEach(doc => {
      viajes.push({ id: doc.id, ...doc.data() } as Viaje);
    });

    return { success: true, data: viajes };
  } catch (error: any) {
    console.error('❌ Error getViajesActivos:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Wrapper que lee uid/role desde las cookies de sesión y devuelve los viajes del cliente autenticado.
 * Llamable desde componentes cliente via useEffect.
 */
export async function getMyViajes(): Promise<{ success: boolean; data?: Viaje[]; error?: string }> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;

  if (!uid || !role) return { success: false, error: 'No autenticado' };
  return getViajesActivos(uid, role);
}

/**
 * Devuelve TODOS los viajes (incluidos Entregados) para uso del monitor/admin.
 */
export async function getAllViajesOperaciones(): Promise<{ success: boolean; data?: Viaje[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;

  if (role !== 'admin' && role !== 'monitor') {
    return { success: false, error: 'No autorizado' };
  }

  try {
    const snapshot = await db.collection('viajes').get();
    const viajes: Viaje[] = [];
    snapshot.forEach(doc => viajes.push({ id: doc.id, ...doc.data() } as Viaje));
    return { success: true, data: viajes };
  } catch (error: any) {
    console.error('❌ Error getAllViajesOperaciones:', error);
    return { success: false, error: error.message };
  }
}

export async function updateViajeStatus(
  viajeId: string,
  nuevoEstatus: string,
  eta: string,
  role: UserRole,
  progreso?: number,
  alerta?: string | null
): Promise<{ success: boolean; error?: string }> {
  if (role !== 'admin' && role !== 'monitor') {
    return { success: false, error: 'No tienes permisos para realizar esta acción' };
  }

  try {
    const update: Record<string, any> = {
      estatus: nuevoEstatus,
      eta,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    if (progreso !== undefined) update.progreso = Math.min(100, Math.max(0, progreso));
    if (alerta !== undefined) update.alerta = alerta;

    await db.collection('viajes').doc(viajeId).update(update);
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error updateViajeStatus:', error);
    return { success: false, error: error.message };
  }
}

export async function startTrip(
  viajeId: string,
  trackingUrl: string,
  role: UserRole
): Promise<{ success: boolean; error?: string }> {
  if (role !== 'admin' && role !== 'monitor') {
    return { success: false, error: 'No tienes permisos para realizar esta acción' };
  }

  try {
    const viajeRef = db.collection('viajes').doc(viajeId);
    const viajeDoc = await viajeRef.get();

    await viajeRef.update({
      estatus: 'En Tránsito',
      cuentaEspejoUrl: trackingUrl,
      fechaSalidaReal: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Buscar el email del cliente en la colección usuarios
    const clienteId = viajeDoc.data()?.clienteId as string | undefined;
    let clienteEmail: string | undefined;
    if (clienteId) {
      try {
        const usuarioDoc = await db.collection('usuarios').doc(clienteId).get();
        if (usuarioDoc.exists) {
          clienteEmail = usuarioDoc.data()?.email as string | undefined;
        }
      } catch {
        // no bloquear si falla el lookup
      }
    }

    if (clienteEmail) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const viaje = viajeDoc.data() as any;
        await resend.emails.send({
          from: 'MORF Logistics <operaciones@morf.mx>',
          to: [clienteEmail],
          subject: `Tu carga ${viajeId} ya está en movimiento`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1e293b">
              <div style="background:linear-gradient(135deg,#7C3AED,#14B8A6);padding:24px;border-radius:12px;margin-bottom:24px;text-align:center">
                <h1 style="color:white;margin:0;font-size:22px">Tu carga está en camino 🚛</h1>
              </div>
              <p>Hola,</p>
              <p>El viaje <strong>${viajeId}</strong> (${viaje?.origen ?? ''} → ${viaje?.destino ?? ''}) ha iniciado su ruta.</p>
              <p><strong>Rastreo en tiempo real:</strong><br/>
                <a href="${trackingUrl}" style="color:#7C3AED">${trackingUrl}</a>
              </p>
              <p style="color:#64748b;font-size:12px;border-top:1px solid #e2e8f0;padding-top:16px;margin-top:24px">
                MORF Logistics Platform — Torre de Control
              </p>
            </div>`,
        });
      } catch {
        // notificación opcional: no romper el flujo si Resend falla
      }
    }

    console.log(`✅ Viaje ${viajeId} iniciado. Tracking: ${trackingUrl}`);
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error startTrip:', error);
    return { success: false, error: error.message || 'Error al iniciar el viaje' };
  }
}

export async function sendExpedienteToCarrier(
  viajeId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const doc = await db.collection('viajes').doc(viajeId).get();
    if (!doc.exists) return { success: false, error: 'Viaje no encontrado' };

    const viaje = { id: doc.id, ...doc.data() } as any;
    const cp = viaje.datosCartaPorte;

    const resend = new Resend(process.env.RESEND_API_KEY);

    const htmlBody = `
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: Arial, sans-serif; background: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
  .card { background: #fff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 32px; max-width: 640px; margin: 0 auto; }
  h1 { font-size: 20px; color: #7C3AED; margin: 0 0 4px; }
  .sub { font-size: 13px; color: #64748b; margin: 0 0 24px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8; margin: 24px 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  td { padding: 10px 12px; border-bottom: 1px solid #f1f5f9; }
  td:first-child { font-weight: 600; color: #475569; width: 45%; }
  td:last-child { color: #1e293b; }
  .badge { display: inline-block; background: #ede9fe; color: #7C3AED; font-size: 11px; font-weight: 700; padding: 2px 10px; border-radius: 99px; }
  .footer { margin-top: 32px; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 16px; }
</style>
</head>
<body>
<div class="card">
  <h1>Expediente de Embarque</h1>
  <p class="sub">Viaje <strong>${viajeId}</strong> — MORF Logistics Platform</p>

  <h2>Ruta</h2>
  <table>
    <tr><td>Origen</td><td>${viaje.origen ?? '—'}</td></tr>
    <tr><td>Destino</td><td>${viaje.destino ?? '—'}</td></tr>
    <tr><td>Contenedor</td><td>${viaje.contenedor ?? '—'}</td></tr>
    <tr><td>Configuración</td><td><span class="badge">${viaje.tipo ?? '—'}</span></td></tr>
    <tr><td>ETA</td><td>${viaje.eta ?? '—'}</td></tr>
  </table>

  ${cp ? `
  <h2>Datos Fiscales — Remitente (Origen)</h2>
  <table>
    <tr><td>Razón Social</td><td>${cp.origen?.razonSocial ?? '—'}</td></tr>
    <tr><td>RFC</td><td>${cp.origen?.rfc ?? '—'}</td></tr>
    <tr><td>Código Postal</td><td>${cp.origen?.cp ?? '—'}</td></tr>
  </table>

  <h2>Datos Fiscales — Destinatario</h2>
  <table>
    <tr><td>Razón Social</td><td>${cp.destino?.razonSocial ?? '—'}</td></tr>
    <tr><td>RFC</td><td>${cp.destino?.rfc ?? '—'}</td></tr>
    <tr><td>Código Postal</td><td>${cp.destino?.cp ?? '—'}</td></tr>
  </table>

  <h2>Mercancía</h2>
  <table>
    <tr><td>Descripción</td><td>${cp.carga?.descripcion ?? '—'}</td></tr>
    <tr><td>Peso Bruto Real</td><td>${cp.carga?.pesoBruto ?? '—'} TN</td></tr>
    <tr><td>Valor Declarado</td><td>$${(cp.carga?.valorDeclarado ?? 0).toLocaleString('es-MX')} MXN</td></tr>
    <tr><td>Venc. Días Libres</td><td>${cp.fechaVencimientoDiasLibres ?? '—'}</td></tr>
    ${cp.facturaFileName ? `<tr><td>Factura / Packing List</td><td>${cp.facturaFileName}</td></tr>` : ''}
  </table>
  ` : '<p style="color:#ef4444;font-size:13px;">⚠️ Instrucciones de embarque aún no recibidas del cliente.</p>'}

  <div class="footer">
    Este expediente fue generado automáticamente por la plataforma MORF Logistics.<br />
    Por favor no responder a este correo. Para dudas, contacte a operaciones@morf.mx
  </div>
</div>
</body>
</html>`;

    await resend.emails.send({
      from: 'MORF Logistics <operaciones@morf.mx>',
      to: ['operaciones@transportista.com'],
      subject: `[Expediente] Viaje ${viajeId} — ${viaje.origen ?? ''} → ${viaje.destino ?? ''}`,
      html: htmlBody,
    });

    await db.collection('viajes').doc(viajeId).update({
      expedienteEnviado: true,
      estatusExpediente: 'Expediente Enviado',
      expedienteEnviadoAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log(`✅ Expediente enviado al transportista para viaje: ${viajeId}`);
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error sendExpedienteToCarrier:', error);
    return { success: false, error: error.message || 'Error al enviar el expediente' };
  }
}

export interface Usuario {
  id: string;
  empresa: string;
  email: string;
  nombre: string;
  role: UserRole;
}

export async function getUsuarios(): Promise<{ success: boolean; data?: Usuario[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  try {
    const snapshot = await db.collection('usuarios').get();
    const usuarios: Usuario[] = [];
    snapshot.forEach(doc => {
      const d = doc.data();
      usuarios.push({
        id: doc.id,
        empresa: d.empresa ?? '',
        email: d.email ?? '',
        nombre: d.nombre ?? '',
        role: (d.role ?? 'cliente') as UserRole,
      });
    });
    return { success: true, data: usuarios };
  } catch (error: any) {
    console.error('❌ Error getUsuarios:', error);
    return { success: false, error: error.message };
  }
}

export async function attachDocumentos(
  viajeId: string,
  cartaPorteUrl: string,
  cuentaEspejoUrl: string,
  role: UserRole
): Promise<{ success: boolean; error?: string }> {
  if (role !== 'admin' && role !== 'monitor') {
    return { success: false, error: 'No tienes permisos para realizar esta acción' };
  }

  try {
    await db.collection('viajes').doc(viajeId).update({
      cartaPorteUrl: cartaPorteUrl,
      cuentaEspejoUrl: cuentaEspejoUrl,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error attachDocumentos:', error);
    return { success: false, error: error.message };
  }
}
