"use server";

import * as admin from 'firebase-admin';

// Inicialización de Firebase Admin (reutilizando lógica si ya existe)
if (!admin.apps.length) {
  try {
    admin.initializeApp({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    });
  } catch (error) {
    console.error('❌ Error al inicializar Firebase Admin en Server Actions:', error);
  }
}

const db = admin.firestore();

// ═══════════════════════════════════════════
// TYPES & INTERFACES
// ═══════════════════════════════════════════
export type UserRole = 'cliente' | 'monitor' | 'admin';

export interface Viaje {
  id: string;
  clienteId: string;
  origen: string;
  destino: string;
  contenedor: string;
  estatus: string; // 'En Tránsito', 'Cargando en Terminal', 'Entregado', etc.
  progreso: number;
  eta: string;
  tipo: 'Sencillo' | 'Full';
  alerta?: string | null;
  cartaPorteUrl?: string | null;
  cuentaEspejoUrl?: string | null;
  createdAt?: any;
}

// ═══════════════════════════════════════════
// CAPA DE ACCESO A DATOS (DAL)
// ═══════════════════════════════════════════

/**
 * Obtiene los viajes activos según el rol del usuario.
 */
export async function getViajesActivos(userId: string, role: UserRole): Promise<{ success: boolean; data?: Viaje[]; error?: string }> {
  try {
    const viajesRef = db.collection('viajes');
    let snapshot;

    if (role === 'admin' || role === 'monitor') {
      // Monitor/Admin ven todos los viajes activos (no entregados)
      snapshot = await viajesRef.where('estatus', '!=', 'Entregado').get();
    } else {
      // Cliente solo ve los suyos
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
 * Actualiza el estatus y ETA de un viaje (Solo Admin/Monitor)
 */
export async function updateViajeStatus(
  viajeId: string, 
  nuevoEstatus: string, 
  eta: string, 
  role: UserRole
): Promise<{ success: boolean; error?: string }> {
  if (role !== 'admin' && role !== 'monitor') {
    return { success: false, error: 'No tienes permisos para realizar esta acción' };
  }

  try {
    await db.collection('viajes').doc(viajeId).update({
      estatus: nuevoEstatus,
      eta: eta,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error updateViajeStatus:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Inyecta los enlaces operativos de Carta Porte y GPS al viaje (Solo Admin/Monitor)
 */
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
