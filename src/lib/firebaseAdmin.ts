import * as admin from 'firebase-admin';

function initAdmin() {
  if (admin.apps.length) return;

  // Strip UTF-8 BOM (﻿) that PowerShell injects when piping to Vercel CLI
  const raw = process.env.FIREBASE_ADMIN_KEY ?? '';
  const key = raw.replace(/^﻿/, '').trim() || undefined;
  console.log('[firebaseAdmin] key present:', !!key, '| length:', key?.length ?? 0);

  let credential: admin.credential.Credential;

  if (key) {
    try {
      const parsed = JSON.parse(key);
      console.log('[firebaseAdmin] JSON parse OK | project_id:', parsed.project_id);
      credential = admin.credential.cert(parsed);
      console.log('[firebaseAdmin] credential.cert() OK');
    } catch (e: any) {
      console.error('[firebaseAdmin] parse/cert error:', e.message);
      credential = admin.credential.applicationDefault();
    }
  } else {
    console.error('[firebaseAdmin] FIREBASE_ADMIN_KEY not set — falling back to ADC');
    credential = admin.credential.applicationDefault();
  }

  admin.initializeApp({
    credential,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  });
  console.log('[firebaseAdmin] initializeApp OK | project:', process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
}

initAdmin();

export { admin };
export const db = admin.firestore();
