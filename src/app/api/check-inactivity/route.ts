import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';
import { notifyAdmins } from '@/app/actions/notifications';

const THRESHOLDS: Record<string, number> = {
  'Cita Registrada': 24,
  'En espera de carga': 12,
  'Cargado': 8,
  'Camino a Recinto Fiscal': 8,
  'Liberado': 6,
  'Iniciando Ruta': 4,
  'Excepción de Entrega': 2,
};

// GET /api/check-inactivity — para Vercel Cron (cada hora)
// Agregar en vercel.json: { "crons": [{ "path": "/api/check-inactivity", "schedule": "0 * * * *" }] }
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const statusesToCheck = Object.keys(THRESHOLDS);
    const snap = await db.collection('viajes')
      .where('estatus', 'in', statusesToCheck)
      .get();

    const now = Date.now();
    const inactivos: { id: string; empresa: string; estatus: string; horas: number }[] = [];

    snap.forEach((doc: any) => {
      const d = doc.data();
      const updatedAt = d.updatedAt?.toDate?.()?.getTime?.() ?? d.createdAt?.toDate?.()?.getTime?.() ?? 0;
      if (!updatedAt) return;

      const horas = Math.round(((now - updatedAt) / 3600000) * 10) / 10;
      const umbral = THRESHOLDS[d.estatus] ?? 24;

      if (horas >= umbral) {
        inactivos.push({ id: doc.id, empresa: d.empresa ?? d.clienteId ?? '—', estatus: d.estatus, horas });
      }
    });

    // Notificar a admins por cada viaje inactivo
    for (const v of inactivos) {
      await notifyAdmins({
        mensaje: `⚠️ Viaje ${v.id} (${v.empresa}) lleva ${v.horas}h sin actualizar en "${v.estatus}".`,
        tipo: 'alerta',
        viajeId: v.id,
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true, inactivos: inactivos.length, viajes: inactivos });
  } catch (error: any) {
    console.error('❌ check-inactivity:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
