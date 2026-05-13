/**
 * SCRIPT DE SEMILLA — MORF Logistics
 * Inicializa las colecciones `usuarios` y `viajes` en Firestore.
 *
 * CÓMO EJECUTAR:
 *
 *   Opción A — Con Application Default Credentials (ADC):
 *     gcloud auth application-default login    (solo la primera vez)
 *     npx tsx scripts/seed-firestore.ts
 *
 *   Opción B — Con Service Account Key:
 *     Descarga la clave desde Firebase Console → Configuración del proyecto
 *       → Cuentas de servicio → Generar nueva clave privada
 *     set GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json
 *     npx tsx scripts/seed-firestore.ts
 *
 *   Opción C — Clave inline en env var:
 *     Añade en .env.local:
 *       FIREBASE_ADMIN_KEY={"type":"service_account",...}
 *     npx tsx scripts/seed-firestore.ts
 */

import * as dotenv from 'dotenv';
import { resolve, isAbsolute, join, basename } from 'path';
import { existsSync, readFileSync, readdirSync } from 'fs';

// Cargar .env.local ANTES de inicializar firebase-admin
dotenv.config({ path: resolve(process.cwd(), '.env.local') });

import * as admin from 'firebase-admin';

// ── Inicialización de Firebase Admin ──────────────────────────────
function loadServiceAccount(): admin.ServiceAccount | null {
  // 1. Variable de entorno con JSON inline
  const adminKeyRaw = process.env.FIREBASE_ADMIN_KEY;
  if (adminKeyRaw) {
    try {
      return JSON.parse(adminKeyRaw) as admin.ServiceAccount;
    } catch {
      console.warn('⚠️  FIREBASE_ADMIN_KEY no es un JSON válido — ignorando');
    }
  }

  // 2. Ruta explícita en GOOGLE_APPLICATION_CREDENTIALS
  const gcpPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (gcpPath) {
    const absPath = isAbsolute(gcpPath) ? gcpPath : join(process.cwd(), gcpPath);
    if (existsSync(absPath)) {
      return JSON.parse(readFileSync(absPath, 'utf-8')) as admin.ServiceAccount;
    }
  }

  // 3. Auto-detectar archivo *adminsdk*.json en la raíz del proyecto
  const cwd = process.cwd();
  const files = readdirSync(cwd).filter(
    f => f.endsWith('.json') && (f.includes('adminsdk') || f === 'serviceAccountKey.json')
  );
  if (files.length > 0) {
    const filePath = join(cwd, files[0]);
    console.log(`🔍 Archivo de credenciales detectado: ${basename(filePath)}`);
    return JSON.parse(readFileSync(filePath, 'utf-8')) as admin.ServiceAccount;
  }

  return null;
}

function initAdmin() {
  if (admin.apps.length) return;

  const sa = loadServiceAccount();
  if (sa) {
    admin.initializeApp({
      credential: admin.credential.cert(sa),
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    });
    console.log('🔐 Firebase Admin: Service Account');
  } else {
    admin.initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
    console.log('🔐 Firebase Admin: ADC (sin clave de servicio detectada)');
  }
}

// ── Constantes del Admin ──────────────────────────────────────────
const ADMIN_EMAIL = 'qfbjupamo@gmail.com';
const ADMIN_NAME = 'Juan Pablo Figueroa Moran';

async function seed() {
  initAdmin();

  const db = admin.firestore();
  const auth = admin.auth();

  console.log(`\n📦 Proyecto: ${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}`);
  console.log('─'.repeat(55));

  // ── TAREA 1: Verificar / crear usuario Admin ──────────────────
  let uid: string;
  try {
    const existing = await auth.getUserByEmail(ADMIN_EMAIL);
    uid = existing.uid;
    console.log(`✅ Firebase Auth: usuario encontrado`);
    console.log(`   UID: ${uid}`);
    console.log(`   Email: ${existing.email}`);
  } catch (err: any) {
    if (err.code === 'auth/user-not-found') {
      console.log(`ℹ️  Usuario no encontrado en Auth. Creando cuenta...`);
      const newUser = await auth.createUser({
        email: ADMIN_EMAIL,
        displayName: ADMIN_NAME,
        emailVerified: true,
      });
      uid = newUser.uid;
      console.log(`✅ Usuario creado en Firebase Auth → UID: ${uid}`);
      console.log(`   ⚠️  Sin contraseña asignada. Usa "Restablecer contraseña" en la consola.`);
    } else {
      throw err;
    }
  }

  // ── TAREA 1 (cont.): Documento en colección `usuarios` ────────
  const usuarioRef = db.collection('usuarios').doc(uid);
  const snap = await usuarioRef.get();

  if (snap.exists) {
    const currentRole = snap.data()?.role;
    if (currentRole !== 'admin') {
      await usuarioRef.update({
        role: 'admin',
        nombre: ADMIN_NAME,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      console.log(`✅ usuarios/${uid}: rol actualizado a "admin" (era "${currentRole}")`);
    } else {
      console.log(`✅ usuarios/${uid}: ya tiene role "admin". Sin cambios.`);
    }
  } else {
    await usuarioRef.set({
      nombre: ADMIN_NAME,
      email: ADMIN_EMAIL,
      role: 'admin',
      empresa: 'MORF Logistics',
      telefono: '',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`✅ usuarios/${uid}: documento creado con role "admin"`);
  }

  // ── TAREA 2: Viaje de prueba ──────────────────────────────────
  const viajeRef = db.collection('viajes').doc('TRP-TEST');
  const viajeSnap = await viajeRef.get();

  if (viajeSnap.exists) {
    console.log(`ℹ️  viajes/TRP-TEST: ya existe. Sin cambios.`);
  } else {
    await viajeRef.set({
      clienteId: 'SYSTEM',
      empresa: 'MORF Logistics (Seed)',
      origen: 'Lázaro Cárdenas, MICH',
      destino: 'Uruapan, MICH',
      contenedor: 'SEED-001',
      tipo: 'Sencillo',
      estatus: 'En asignación de unidad',
      progreso: 0,
      eta: 'Por confirmar',
      alerta: null,
      datosCartaPorte: null,
      cuentaEspejoUrl: null,
      cartaPorteUrl: null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`✅ viajes/TRP-TEST: documento de prueba creado`);
  }

  console.log('─'.repeat(55));
  console.log('\n🎉 Seed completado.');
  console.log(`\n   → Verifica en Firebase Console → Firestore:`);
  console.log(`     https://console.firebase.google.com/project/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/firestore`);
  console.log(`\n   → Tu UID de administrador: ${uid}`);
  console.log(`     (Guárdalo si necesitas hacer referencia directa)\n`);
}

seed().catch(err => {
  console.error('\n❌ Error durante el seed:', err.message);
  if (err.message?.includes('Could not load the default credentials')) {
    console.error('\n💡 Solución: ejecuta uno de los siguientes comandos y vuelve a intentar:');
    console.error('   gcloud auth application-default login');
    console.error('   — O —');
    console.error('   Añade FIREBASE_ADMIN_KEY=<json-de-cuenta-servicio> en .env.local');
    console.error('   (Descárgalo desde Firebase Console → Configuración → Cuentas de servicio)');
  }
  process.exit(1);
});
