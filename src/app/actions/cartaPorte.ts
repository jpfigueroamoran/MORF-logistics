"use server";

import { admin, db } from '@/lib/firebaseAdmin';
import { cookies } from 'next/headers';

export interface CartaPorteData {
  origen: {
    razonSocial: string;
    rfc: string;
    cp: string;
  };
  destino: {
    razonSocial: string;
    rfc: string;
    cp: string;
  };
  carga: {
    descripcion: string;
    pesoBruto: number;
    valorDeclarado: number;
  };
  fechaVencimientoDiasLibres: string;
  facturaFileName?: string;
}

export async function submitCartaPorteData(
  viajeId: string,
  data: CartaPorteData
): Promise<{ success: boolean; error?: string }> {
  try {
    // Verificar autenticación
    const cookieStore = await cookies();
    const uid = cookieStore.get('user_uid')?.value;

    if (!uid) {
      return { success: false, error: 'No autenticado' };
    }

    const viajeRef = db.collection('viajes').doc(viajeId);
    const viajeDoc = await viajeRef.get();

    if (!viajeDoc.exists) {
      return { success: false, error: 'Viaje no encontrado' };
    }

    // Verificar que el viaje pertenece al cliente autenticado
    const clienteId = viajeDoc.data()?.clienteId;
    if (clienteId !== uid) {
      return { success: false, error: 'No tienes permisos sobre este viaje' };
    }

    await viajeRef.update({
      datosCartaPorte: data,
      estatus: 'Documentación Recibida',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    console.log(`✅ Instrucciones de Carta Porte guardadas para viaje: ${viajeId}`);
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error submitCartaPorteData:', error);
    return { success: false, error: error.message || 'Error al guardar las instrucciones' };
  }
}
