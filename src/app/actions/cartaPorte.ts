"use server";

import { admin, db } from '@/lib/firebaseAdmin';
import { cookies } from 'next/headers';
import { notifyAdmins } from '@/app/actions/notifications';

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
  facturaUrl?: string;
  facturaFileName?: string;
  maniobrasUrl?: string;
  maniobrasFileName?: string;
  /** Fecha y hora de la cita en terminal (datetime-local string) */
  fechaHoraCita?: string;
  /** PDF/imagen del comprobante de cita de terminal */
  comprobanteCitaUrl?: string;
  comprobanteFileName?: string;
}

export async function submitCartaPorteData(
  viajeId: string,
  data: CartaPorteData
): Promise<{ success: boolean; error?: string }> {
  try {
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

    const viajeData = viajeDoc.data()!;
    const clienteId = viajeData?.clienteId;
    if (clienteId !== uid) {
      return { success: false, error: 'No tienes permisos sobre este viaje' };
    }

    // Si incluye cita terminal → Cita Registrada; solo docs → Documentación Recibida
    const nuevoEstatus = data.fechaHoraCita ? 'Cita Registrada' : 'Documentación Recibida';

    await viajeRef.update({
      datosCartaPorte: data,
      estatus: nuevoEstatus,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Notificar a todos los admins/administrativos
    const empresa = viajeData.empresa ?? clienteId;
    const mensaje = data.fechaHoraCita
      ? `${empresa} registró cita de terminal para el viaje ${viajeId}`
      : `${empresa} subió documentación para el viaje ${viajeId}`;

    await notifyAdmins({ mensaje, tipo: 'info', viajeId });

    console.log(`✅ CartaPorte [${nuevoEstatus}] guardado para viaje: ${viajeId}`);
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error submitCartaPorteData:', error);
    return { success: false, error: error.message || 'Error al guardar las instrucciones' };
  }
}
