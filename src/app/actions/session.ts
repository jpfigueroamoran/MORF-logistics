"use server";

import { admin, db } from '@/lib/firebaseAdmin';
import { cookies } from 'next/headers';

export async function createSession(
  uid: string,
  idToken: string
): Promise<{ success: boolean; role?: string; redirectTo?: string; error?: string }> {
  try {
    await admin.auth().verifyIdToken(idToken);

    const userDoc = await db.collection('usuarios').doc(uid).get();
    const role: string = userDoc.exists ? (userDoc.data()?.role ?? 'cliente') : 'cliente';

    const cookieStore = await cookies();
    const opts = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      sameSite: 'lax' as const,
    };
    cookieStore.set('auth_token', idToken, opts);
    cookieStore.set('user_role', role, opts);
    cookieStore.set('user_uid', uid, opts);

    const redirectTo = role === 'admin' ? '/admin' : role === 'administrativo' ? '/monitor' : '/dashboard';
    return { success: true, role, redirectTo };
  } catch (error: any) {
    const msg = error?.message ?? String(error);
    console.error('❌ Error createSession:', msg);
    return { success: false, error: msg };
  }
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete('auth_token');
  cookieStore.delete('user_role');
  cookieStore.delete('user_uid');
}
