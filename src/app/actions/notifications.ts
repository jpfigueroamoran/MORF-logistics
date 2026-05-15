"use server";

import { admin, db } from '@/lib/firebaseAdmin';
import { cookies } from 'next/headers';

export type NotificacionTipo = 'info' | 'alerta' | 'exito';

export interface Notificacion {
  id: string;
  userId: string;
  mensaje: string;
  tipo: NotificacionTipo;
  leido: boolean;
  viajeId?: string;
  createdAt: string | null;
}

export async function sendNotification(
  userId: string,
  data: { mensaje: string; tipo: NotificacionTipo; viajeId?: string }
): Promise<void> {
  try {
    await db.collection('notificaciones').add({
      userId,
      mensaje: data.mensaje,
      tipo: data.tipo,
      leido: false,
      viajeId: data.viajeId ?? null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (err) {
    console.error('❌ sendNotification:', err);
  }
}

/** Sends an in-app notification to all admin + administrativo users */
export async function notifyAdmins(data: {
  mensaje: string;
  tipo: NotificacionTipo;
  viajeId?: string;
}): Promise<void> {
  try {
    const snap = await db
      .collection('usuarios')
      .where('role', 'in', ['admin', 'administrativo'])
      .get();

    if (snap.empty) return;

    const batch = db.batch();
    snap.docs.forEach(doc => {
      const ref = db.collection('notificaciones').doc();
      batch.set(ref, {
        userId: doc.id,
        mensaje: data.mensaje,
        tipo: data.tipo,
        leido: false,
        viajeId: data.viajeId ?? null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    console.error('❌ notifyAdmins:', err);
  }
}

export async function getMyNotificaciones(limit = 10): Promise<{
  success: boolean;
  data?: Notificacion[];
  unread?: number;
  error?: string;
}> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  if (!uid) return { success: false, error: 'No autenticado' };

  try {
    const snap = await db
      .collection('notificaciones')
      .where('userId', '==', uid)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();

    const toISO = (v: any): string | null =>
      v && typeof v.toDate === 'function' ? v.toDate().toISOString() : null;

    const data: Notificacion[] = snap.docs.map(d => ({
      id: d.id,
      userId: d.data().userId,
      mensaje: d.data().mensaje ?? '',
      tipo: (d.data().tipo ?? 'info') as NotificacionTipo,
      leido: d.data().leido ?? false,
      viajeId: d.data().viajeId ?? undefined,
      createdAt: toISO(d.data().createdAt),
    }));

    const unread = data.filter(n => !n.leido).length;
    return { success: true, data, unread };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function markNotificacionLeida(notifId: string): Promise<void> {
  try {
    await db.collection('notificaciones').doc(notifId).update({ leido: true });
  } catch {}
}

export async function markAllNotificacionesLeidas(): Promise<void> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  if (!uid) return;

  try {
    const snap = await db
      .collection('notificaciones')
      .where('userId', '==', uid)
      .where('leido', '==', false)
      .get();

    if (snap.empty) return;
    const batch = db.batch();
    snap.docs.forEach(d => batch.update(d.ref, { leido: true }));
    await batch.commit();
  } catch {}
}
