"use server";

import { cookies } from 'next/headers';
import { admin } from '@/lib/firebaseAdmin';

export async function setSessionCookies(idToken: string) {
  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    const uid = decodedToken.uid;

    const db = admin.firestore();
    const userDoc = await db.collection('usuarios').doc(uid).get();
    const role: string = userDoc.exists ? (userDoc.data()?.role ?? 'cliente') : 'cliente';

    const cookieStore = await cookies();
    const opts = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    };
    cookieStore.set('auth_token', idToken, opts);
    cookieStore.set('user_role', role, opts);

    return { success: true, role };
  } catch (error) {
    console.error('❌ Error setting session cookies:', error);
    return { success: false };
  }
}

export async function clearSessionCookies() {
  const cookieStore = await cookies();
  cookieStore.delete('auth_token');
  cookieStore.delete('user_role');
  return { success: true };
}
