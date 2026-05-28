"use server";

import { admin, db } from '@/lib/firebaseAdmin';
import { cookies } from 'next/headers';
import { Resend } from 'resend';
import crypto from 'crypto';

const resend = new Resend(process.env.RESEND_API_KEY);

export type DuracionHoras = 24 | 48 | 72 | 168;

export interface InvitacionData {
  id: string;
  token: string;
  viajeId: string;
  emailDestino: string;
  nombreAgencia: string;
  horas: DuracionHoras;
  expiresAt: string;
  activo: boolean;
  tipo?: 'agente' | 'transportista';
}

export async function createInvitacion(
  viajeId: string,
  emailDestino: string,
  nombreAgencia: string,
  horas: DuracionHoras
): Promise<{ success: boolean; expiresAt?: string; error?: string }> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  if (!uid) return { success: false, error: 'No autenticado' };

  const viajeDoc = await db.collection('viajes').doc(viajeId).get();
  if (!viajeDoc.exists || viajeDoc.data()?.clienteId !== uid) {
    return { success: false, error: 'No tienes permisos sobre este viaje' };
  }

  // Revocar invitaciones activas previas del mismo viaje
  const existing = await db.collection('invitaciones')
    .where('viajeId', '==', viajeId)
    .where('clienteId', '==', uid)
    .where('activo', '==', true)
    .get();

  if (!existing.empty) {
    const batch = db.batch();
    existing.forEach(doc => batch.update(doc.ref, { activo: false }));
    await batch.commit();
  }

  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + horas * 60 * 60 * 1000);

  await db.collection('invitaciones').add({
    token,
    viajeId,
    clienteId: uid,
    emailDestino,
    nombreAgencia,
    horas,
    expiresAt: admin.firestore.Timestamp.fromDate(expiresAt),
    creadoAt: admin.firestore.FieldValue.serverTimestamp(),
    activo: true,
  });

  const viaje = viajeDoc.data()!;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://morf-logistics.vercel.app';
  const portalUrl = `${baseUrl}/portal/${token}`;
  const duracionLabel = horas === 168 ? '7 días' : `${horas} horas`;
  const fechaExpiry = expiresAt.toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Mexico_City' });

  await resend.emails.send({
    from: 'MORF Logistics <no-reply@morflogistics.com>',
    to: emailDestino,
    subject: `Acceso a embarque ${viaje.contenedor ?? viajeId} — MORF Logistics`,
    html: `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body style="font-family:sans-serif;background:#f8fafc;margin:0;padding:32px;">
      <div style="max-width:600px;margin:0 auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
        <div style="background:#1e293b;padding:28px 32px;">
          <span style="color:white;font-weight:800;font-size:22px;">MORF</span>
          <span style="color:#94a3b8;font-weight:400;font-size:18px;margin-left:8px;">Logistics</span>
        </div>
        <div style="padding:32px;">
          <h2 style="color:#0f172a;margin:0 0 8px;">Acceso a Embarque Asignado</h2>
          <p style="color:#475569;margin:0 0 24px;">${nombreAgencia}, tienes acceso temporal al siguiente embarque.</p>
          <div style="background:#f1f5f9;border-radius:12px;padding:20px;margin-bottom:24px;">
            <table style="width:100%;border-collapse:collapse;">
              <tr>
                <td style="padding:6px 0;"><p style="margin:0;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em;">Contenedor</p><p style="margin:4px 0 0;font-weight:700;color:#0f172a;">${viaje.contenedor ?? '—'}</p></td>
                <td style="padding:6px 0;"><p style="margin:0;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em;">Estatus</p><p style="margin:4px 0 0;font-weight:700;color:#0f172a;">${viaje.estatus}</p></td>
              </tr>
              <tr>
                <td style="padding:6px 0;"><p style="margin:0;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em;">Origen</p><p style="margin:4px 0 0;color:#475569;">${viaje.origen}</p></td>
                <td style="padding:6px 0;"><p style="margin:0;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em;">Destino</p><p style="margin:4px 0 0;color:#475569;">${viaje.destino}</p></td>
              </tr>
            </table>
          </div>
          <a href="${portalUrl}" style="display:block;background:#7c3aed;color:white;text-align:center;padding:14px 24px;border-radius:10px;font-weight:700;font-size:16px;text-decoration:none;margin-bottom:20px;">Ver Embarque →</a>
          <p style="color:#94a3b8;font-size:13px;text-align:center;margin:0;">Acceso válido por ${duracionLabel} — expira el ${fechaExpiry}.<br/>No compartas este enlace con terceros.</p>
        </div>
      </div>
    </body></html>`,
  });

  return { success: true, expiresAt: expiresAt.toISOString() };
}

export async function getInvitacionActiva(
  viajeId: string
): Promise<{ data?: InvitacionData }> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  if (!uid) return {};

  const snap = await db.collection('invitaciones')
    .where('viajeId', '==', viajeId)
    .where('clienteId', '==', uid)
    .where('activo', '==', true)
    .get();

  if (snap.empty) return {};

  // Find the most recent non-expired one
  for (const doc of snap.docs) {
    const d = doc.data();
    const expiresAt: Date = d.expiresAt.toDate();
    if (expiresAt > new Date()) {
      return {
        data: {
          id: doc.id,
          token: d.token,
          viajeId: d.viajeId,
          emailDestino: d.emailDestino,
          nombreAgencia: d.nombreAgencia,
          horas: d.horas,
          expiresAt: expiresAt.toISOString(),
          activo: true,
        },
      };
    }
    // expired — clean up
    await doc.ref.update({ activo: false });
  }
  return {};
}

export async function createInvitacionTransportista(
  viajeId: string,
  emailTransportista: string,
  nombreTransportista: string
): Promise<{ success: boolean; token?: string; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };

  const viajeDoc = await db.collection('viajes').doc(viajeId).get();
  if (!viajeDoc.exists) return { success: false, error: 'Viaje no encontrado' };

  // Revocar token anterior de tipo transportista para este viaje
  const existing = await db.collection('invitaciones')
    .where('viajeId', '==', viajeId)
    .where('tipo', '==', 'transportista')
    .where('activo', '==', true)
    .get();

  if (!existing.empty) {
    const batch = db.batch();
    existing.forEach(doc => batch.update(doc.ref, { activo: false }));
    await batch.commit();
  }

  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 168 * 3600000); // 7 días

  await db.collection('invitaciones').add({
    token,
    viajeId,
    clienteId: viajeDoc.data()?.clienteId ?? '',
    emailDestino: emailTransportista,
    nombreAgencia: nombreTransportista,
    tipo: 'transportista',
    horas: 168,
    expiresAt: admin.firestore.Timestamp.fromDate(expiresAt),
    creadoAt: admin.firestore.FieldValue.serverTimestamp(),
    activo: true,
  });

  const v = viajeDoc.data()!;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://morf-logistics.vercel.app';
  const portalUrl = `${baseUrl}/portal/${token}`;

  try {
    await resend.emails.send({
      from: 'MORF Logistics <operaciones@morf.mx>',
      to: [emailTransportista],
      subject: `📋 Expediente de embarque — ${v.contenedor ?? viajeId}`,
      html: `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body style="font-family:sans-serif;background:#f8fafc;margin:0;padding:32px;">
        <div style="max-width:600px;margin:0 auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          <div style="background:#0f172a;padding:28px 32px;">
            <span style="color:white;font-weight:800;font-size:22px;">MORF</span>
            <span style="color:#94a3b8;font-weight:400;font-size:18px;margin-left:8px;">Logistics</span>
          </div>
          <div style="padding:32px;">
            <h2 style="color:#0f172a;margin:0 0 8px;">Expediente de Embarque Asignado</h2>
            <p style="color:#475569;margin:0 0 24px;">${nombreTransportista}, tienes acceso al expediente completo de este embarque.</p>
            <div style="background:#f1f5f9;border-radius:12px;padding:20px;margin-bottom:24px;">
              <table style="width:100%;border-collapse:collapse;">
                <tr>
                  <td style="padding:6px 0;"><p style="margin:0;font-size:11px;color:#94a3b8;text-transform:uppercase;">Contenedor</p><p style="margin:4px 0 0;font-weight:700;color:#0f172a;">${v.contenedor ?? '—'}</p></td>
                  <td style="padding:6px 0;"><p style="margin:0;font-size:11px;color:#94a3b8;text-transform:uppercase;">Estatus</p><p style="margin:4px 0 0;font-weight:700;color:#0f172a;">${v.estatus}</p></td>
                </tr>
                <tr>
                  <td style="padding:6px 0;"><p style="margin:0;font-size:11px;color:#94a3b8;text-transform:uppercase;">Origen</p><p style="margin:4px 0 0;color:#475569;">${v.origen}</p></td>
                  <td style="padding:6px 0;"><p style="margin:0;font-size:11px;color:#94a3b8;text-transform:uppercase;">Destino</p><p style="margin:4px 0 0;color:#475569;">${v.destino}</p></td>
                </tr>
              </table>
            </div>
            <p style="color:#475569;font-size:14px;margin-bottom:16px;">Desde este portal podrás revisar toda la documentación, ver los datos aduanales y <strong>confirmar la entrega</strong> una vez que la mercancía llegue a su destino.</p>
            <a href="${portalUrl}" style="display:block;background:#0f172a;color:white;text-align:center;padding:14px 24px;border-radius:10px;font-weight:700;font-size:16px;text-decoration:none;margin-bottom:20px;">Abrir Expediente →</a>
            <p style="color:#94a3b8;font-size:13px;text-align:center;margin:0;">Acceso válido por 7 días. No compartir con terceros.</p>
          </div>
        </div>
      </body></html>`,
    });
  } catch { /* email no bloquea */ }

  return { success: true, token };
}

export async function confirmarEntregaTransportista(
  token: string,
  receptor: string,
  observaciones?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const snap = await db.collection('invitaciones')
      .where('token', '==', token)
      .where('activo', '==', true)
      .where('tipo', '==', 'transportista')
      .limit(1)
      .get();

    if (snap.empty) return { success: false, error: 'Token inválido o expirado' };

    const inv = snap.docs[0].data();
    if (inv.expiresAt.toDate() < new Date()) return { success: false, error: 'Este link ha expirado' };

    const viajeRef = db.collection('viajes').doc(inv.viajeId);
    const viajeDoc = await viajeRef.get();
    if (!viajeDoc.exists) return { success: false, error: 'Viaje no encontrado' };

    await viajeRef.update({
      firmaTransportista: {
        receptor: receptor.trim(),
        transportista: inv.nombreAgencia,
        timestamp: new Date().toISOString(),
        observaciones: observaciones?.trim() ?? null,
      },
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Notificar a admins
    const { notifyAdmins } = await import('@/app/actions/notifications');
    await notifyAdmins({
      mensaje: `Transportista ${inv.nombreAgencia} confirmó entrega del viaje ${inv.viajeId}. Receptor: ${receptor.trim()}`,
      tipo: 'exito',
      viajeId: inv.viajeId,
    }).catch(() => {});

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function revokeInvitacion(
  invitacionId: string
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  if (!uid) return { success: false, error: 'No autenticado' };

  const ref = db.collection('invitaciones').doc(invitacionId);
  const doc = await ref.get();
  if (!doc.exists || doc.data()?.clienteId !== uid) {
    return { success: false, error: 'No autorizado' };
  }

  await ref.update({ activo: false });
  return { success: true };
}

export async function validateToken(token: string): Promise<{
  valid: boolean;
  nombreAgencia?: string;
  tipo?: 'agente' | 'transportista';
  expiresAt?: string;
  viaje?: {
    contenedor: string;
    numeroBL: string | null;
    origen: string;
    destino: string;
    estatus: string;
    eta: string;
    progreso: number;
    cuentaEspejoUrl: string | null;
    cartaPorteUrl: string | null;
    podUrl: string | null;
    datosCartaPorte: any;
    datosAduanales: any;
    unidad: any;
    alerta: string | null;
    firmaTransportista: any;
  };
  error?: string;
}> {
  const snap = await db.collection('invitaciones')
    .where('token', '==', token)
    .where('activo', '==', true)
    .limit(1)
    .get();

  if (snap.empty) return { valid: false, error: 'Link inválido o revocado' };

  const doc = snap.docs[0];
  const d = doc.data();
  const expiresAt: Date = d.expiresAt.toDate();

  if (expiresAt < new Date()) {
    await doc.ref.update({ activo: false });
    return { valid: false, error: 'Este link ha expirado' };
  }

  const viajeDoc = await db.collection('viajes').doc(d.viajeId).get();
  if (!viajeDoc.exists) return { valid: false, error: 'Embarque no encontrado' };

  const v = viajeDoc.data()!;
  return {
    valid: true,
    nombreAgencia: d.nombreAgencia,
    tipo: (d.tipo ?? 'agente') as 'agente' | 'transportista',
    expiresAt: expiresAt.toISOString(),
    viaje: {
      contenedor: v.contenedor ?? '—',
      numeroBL: v.numeroBL ?? null,
      origen: v.origen,
      destino: v.destino,
      estatus: v.estatus,
      eta: v.eta ?? 'Por confirmar',
      progreso: v.progreso ?? 0,
      cuentaEspejoUrl: v.cuentaEspejoUrl ?? null,
      cartaPorteUrl: v.cartaPorteUrl ?? null,
      datosCartaPorte: v.datosCartaPorte ?? null,
      alerta: v.alerta ?? null,
      // Datos de despacho (visibles para agente)
      datosAduanales: v.datosAduanales ?? null,
      unidad: v.unidad ?? null,
      // Documentos adjuntos
      podUrl: v.podUrl ?? null,
      firmaTransportista: v.firmaTransportista ?? null,
    },
  };
}
