import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';
import { sendNotification } from '@/app/actions/notifications';
import { Resend } from 'resend';

const STATUSES_NEEDING_DOCS = ['En asignación de unidad'];
const REMINDER_HOURS = [24, 48]; // enviar reminder a las 24h y 48h sin docs

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const now = Date.now();
    let reminded = 0;

    const snap = await db.collection('viajes')
      .where('estatus', 'in', STATUSES_NEEDING_DOCS)
      .get();

    for (const doc of snap.docs) {
      const v = doc.data();
      if (v.datosCartaPorte) continue; // ya tiene docs

      const createdAt: Date | undefined = v.createdAt?.toDate?.();
      if (!createdAt) continue;

      const horasTranscurridas = (now - createdAt.getTime()) / 3600000;

      // Sólo enviar en la ventana de 24h o 48h (±1h tolerance)
      const enVentana = REMINDER_HOURS.some(h => horasTranscurridas >= h && horasTranscurridas < h + 1);
      if (!enVentana) continue;

      const clienteId = v.clienteId as string;
      const empresa = v.empresa ?? clienteId;
      const viajeId = doc.id;

      // In-app notification
      await sendNotification(clienteId, {
        mensaje: `📋 El viaje ${viajeId} (${v.origen} → ${v.destino}) lleva ${Math.floor(horasTranscurridas)}h esperando tus instrucciones de embarque. Por favor súbelas para no retrasar el despacho.`,
        tipo: 'alerta',
        viajeId,
      }).catch(() => {});

      // Email reminder
      try {
        const usuarioDoc = await db.collection('usuarios').doc(clienteId).get();
        const email = usuarioDoc.data()?.email as string | undefined;
        if (email) {
          await resend.emails.send({
            from: 'MORF Logistics <operaciones@morf.mx>',
            to: [email],
            subject: `⏰ Instrucciones de embarque pendientes — ${viajeId}`,
            html: `
              <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1e293b">
                <div style="background:linear-gradient(135deg,#f59e0b,#d97706);padding:24px;border-radius:12px;margin-bottom:24px;text-align:center">
                  <h1 style="color:white;margin:0;font-size:20px">⏰ Documentación Pendiente</h1>
                </div>
                <p>Hola <strong>${empresa}</strong>,</p>
                <p>El viaje <strong>${viajeId}</strong> (<em>${v.origen ?? ''} → ${v.destino ?? ''}</em>) lleva <strong>${Math.floor(horasTranscurridas)} horas</strong> esperando tus instrucciones de embarque.</p>
                <p>Sin este documento no podemos coordinar el despacho aduanero ni la fecha de cita en terminal.</p>
                <div style="background:#fef3c7;border:1px solid #fcd34d;border-radius:8px;padding:16px;margin:20px 0">
                  <p style="margin:0;font-size:14px;color:#92400e"><strong>¿Qué necesitamos?</strong></p>
                  <ul style="color:#92400e;font-size:14px;margin-top:8px">
                    <li>Datos fiscales del remitente y destinatario (RFC, razón social, C.P.)</li>
                    <li>Descripción y peso de la mercancía</li>
                    <li>Fecha vencimiento de días libres en puerto</li>
                    <li>Factura comercial (PDF o XML)</li>
                  </ul>
                </div>
                <a href="https://morf-logistics.vercel.app/dashboard" style="display:inline-block;background:#7c3aed;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;margin:8px 0">
                  Subir instrucciones →
                </a>
                <p style="color:#64748b;font-size:12px;border-top:1px solid #e2e8f0;padding-top:16px;margin-top:24px">
                  MORF Logistics Platform
                </p>
              </div>`,
          });
        }
      } catch { /* email no bloquea */ }

      reminded++;
    }

    return NextResponse.json({ ok: true, reminded });
  } catch (error: any) {
    console.error('❌ remind-docs:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
