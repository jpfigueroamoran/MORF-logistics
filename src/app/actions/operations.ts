"use server";

import { admin, db } from '@/lib/firebaseAdmin';
import { cookies } from 'next/headers';
import { Resend } from 'resend';

// ═══════════════════════════════════════════
// TYPES & INTERFACES
// ═══════════════════════════════════════════
import { PRIMARY_CARRIER_ID, HITO_STATUSES_NOTIFY_CLIENT } from '@/lib/tripConstants';
import { sendNotification, notifyAdmins } from '@/app/actions/notifications';
export type UserRole = 'admin' | 'administrativo' | 'cliente';

// ── Lead desde Firestore (pipeline B2B) ──────────────────────────────────────
export interface LeadProspecto {
  firestoreId: string;
  nombre: string;
  empresa: string;
  email: string;
  telefono: string;
  origen: string;
  destino: string;
  configuracion: string;
  pesoTon: number;
  tipoContenedor?: string;
}

// ── Nota de bitácora ─────────────────────────────────────────────────────────
export interface Nota {
  id: string;
  texto: string;
  autor: string;
  createdAt: string | null;
}

export interface CitaTerminal {
  fecha: string;
  hora: string;
  direccion: string;
  notas?: string;
}

export interface Viaje {
  tarifaCotizada?: number;
  costoTransporte?: number;
  comisionMorf?: number;
  estatusConciliacion?: string;
  fechaCierreFinanciero?: string | null;
  id: string;
  clienteId: string;
  empresa?: string;
  origen: string;
  destino: string;
  contenedor: string;
  numeroBL?: string | null;
  estatus: string;
  progreso: number;
  eta: string;
  tipo: 'Sencillo' | 'Full';
  alerta?: string | null;
  cartaPorteUrl?: string | null;
  podUrl?: string | null;
  cuentaEspejoUrl?: string | null;
  datosCartaPorte?: any;
  aceptadoPorCliente?: boolean;
  citaTerminal?: CitaTerminal | null;
  createdAt?: string | null;
  fechaSalidaReal?: string | null;
}

// Convierte Firestore Timestamps a ISO string para poder serializar al cliente
function serializeViaje(id: string, data: FirebaseFirestore.DocumentData): Viaje {
  const toISO = (v: any): string | null =>
    v && typeof v.toDate === 'function' ? v.toDate().toISOString() : null;
  return {
    id,
    clienteId: data.clienteId ?? '',
    empresa: data.empresa,
    origen: data.origen ?? '',
    destino: data.destino ?? '',
    contenedor: data.contenedor ?? '',
    estatus: data.estatus ?? '',
    progreso: data.progreso ?? 0,
    eta: data.eta ?? '',
    tipo: data.tipo ?? 'Sencillo',
    alerta: data.alerta ?? null,
    cartaPorteUrl: data.cartaPorteUrl ?? null,
    podUrl: data.podUrl ?? null,
    cuentaEspejoUrl: data.cuentaEspejoUrl ?? null,
    numeroBL: data.numeroBL ?? null,
    datosCartaPorte: data.datosCartaPorte ?? null,
    aceptadoPorCliente: data.aceptadoPorCliente ?? false,
    citaTerminal: data.citaTerminal ?? null,
    createdAt: toISO(data.createdAt),
    fechaSalidaReal: toISO(data.fechaSalidaReal),
    tarifaCotizada: data.tarifaCotizada,
    costoTransporte: data.costoTransporte,
    comisionMorf: data.comisionMorf,
    estatusConciliacion: data.estatusConciliacion,
    fechaCierreFinanciero: toISO(data.fechaCierreFinanciero),
  };
}

// ═══════════════════════════════════════════
// CAPA DE ACCESO A DATOS (DAL)
// ═══════════════════════════════════════════

export async function getSessionInfo(): Promise<{ uid: string | null; role: UserRole | null }> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value ?? null;
  const role = (cookieStore.get('user_role')?.value ?? null) as UserRole | null;
  return { uid, role };
}

export async function getViajesActivos(userId: string, role: UserRole): Promise<{ success: boolean; data?: Viaje[]; error?: string }> {
  try {
    const viajesRef = db.collection('viajes');
    let snapshot;

    if (role === 'admin' || role === 'administrativo') {
      snapshot = await viajesRef.where('estatus', '!=', 'Entregado').get();
    } else {
      snapshot = await viajesRef.where('clienteId', '==', userId).get();
    }

    const viajes: Viaje[] = [];
    snapshot.forEach(doc => {
      const v = serializeViaje(doc.id, doc.data());
      if (role !== 'admin') {
        delete v.tarifaCotizada;
        delete v.costoTransporte;
        delete v.comisionMorf;
      }
      viajes.push(v);
    });

    return { success: true, data: viajes };
  } catch (error: any) {
    console.error('❌ Error getViajesActivos:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Wrapper que lee uid/role desde las cookies de sesión y devuelve los viajes del cliente autenticado.
 * Llamable desde componentes cliente via useEffect.
 */
export async function getMyViajes(): Promise<{ success: boolean; data?: Viaje[]; empresa?: string; uid?: string; error?: string }> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;

  if (!uid || !role) return { success: false, error: 'No autenticado' };

  const [viajesResult, usuarioDoc] = await Promise.all([
    getViajesActivos(uid, role),
    db.collection('usuarios').doc(uid).get(),
  ]);

  const empresa: string | undefined = usuarioDoc.exists
    ? (usuarioDoc.data()?.empresa ?? undefined)
    : undefined;

  return { ...viajesResult, empresa, uid };
}

/**
 * Devuelve TODOS los viajes (incluidos Entregados) para uso del monitor/admin.
 */
export async function getAllViajesOperaciones(): Promise<{ success: boolean; data?: Viaje[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;

  if (role !== 'admin' && role !== 'administrativo') {
    return { success: false, error: 'No autorizado' };
  }

  try {
    const snapshot = await db.collection('viajes').get();
    const viajes: Viaje[] = [];
    snapshot.forEach(doc => viajes.push(serializeViaje(doc.id, doc.data())));
    return { success: true, data: viajes };
  } catch (error: any) {
    console.error('❌ Error getAllViajesOperaciones:', error);
    return { success: false, error: error.message };
  }
}

export async function updateViajeStatus(
  viajeId: string,
  nuevoEstatus: string,
  eta: string,
  role: UserRole,
  progreso?: number,
  alerta?: string | null,
  tarifaCotizada?: number,
  costoTransporte?: number
): Promise<{ success: boolean; error?: string }> {
  if (role !== 'admin' && role !== 'administrativo') {
    return { success: false, error: 'No tienes permisos para realizar esta acción' };
  }

  try {
    const update: Record<string, any> = {
      estatus: nuevoEstatus,
      eta,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    if (progreso !== undefined) update.progreso = Math.min(100, Math.max(0, progreso));
    if (alerta !== undefined) update.alerta = alerta;

    if (nuevoEstatus === 'Entregado') {
      const viajeDoc = await db.collection('viajes').doc(viajeId).get();
      if (viajeDoc.exists) {
        const data = viajeDoc.data();
        update.fechaEntregaReal = admin.firestore.FieldValue.serverTimestamp();
        
        const fechaVencimiento = data?.datosCartaPorte?.fechaVencimientoDiasLibres;
        if (fechaVencimiento) {
          const vencimiento = new Date(fechaVencimiento).getTime();
          const entregaReal = Date.now();
          const diffMs = vencimiento - entregaReal;
          const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
          if (dias > 0) {
            update.ahorroGenerado = dias * 3500;
          } else {
            update.ahorroGenerado = 0;
          }
        }
        
        if (tarifaCotizada !== undefined) update.tarifaCotizada = tarifaCotizada;
        if (costoTransporte !== undefined) update.costoTransporte = costoTransporte;
        const tarifa = tarifaCotizada ?? data?.tarifaCotizada ?? 0;
        const costo = costoTransporte ?? data?.costoTransporte ?? 0;
        update.comisionMorf = tarifa - costo;
        update.fechaCierreFinanciero = admin.firestore.FieldValue.serverTimestamp();
        update.estatusConciliacion = 'pendiente';
      }
    }

    await db.collection('viajes').doc(viajeId).update(update);

    // Notificación in-app al cliente en hitos clave
    if (HITO_STATUSES_NOTIFY_CLIENT.includes(nuevoEstatus as any)) {
      try {
        const viajeSnap = await db.collection('viajes').doc(viajeId).get();
        const clienteId = viajeSnap.data()?.clienteId as string | undefined;
        if (clienteId) {
          const mensajes: Record<string, string> = {
            'Cargado': `Tu contenedor ha sido cargado en terminal — viaje ${viajeId}`,
            'Liberado': `Tu contenedor fue liberado por aduana — viaje ${viajeId}. ¡Inicia Ruta pronto!`,
            'Iniciando Ruta': `Tu carga ya está en camino — viaje ${viajeId}`,
            'Entregado': `Entrega confirmada para el viaje ${viajeId}. ¡Gracias!`,
          };
          await sendNotification(clienteId, {
            mensaje: mensajes[nuevoEstatus] ?? `Tu viaje ${viajeId} avanzó a: ${nuevoEstatus}`,
            tipo: nuevoEstatus === 'Entregado' ? 'exito' : 'info',
            viajeId,
          });
        }
      } catch { /* notificaciones no bloquean */ }
    }

    return { success: true };
  } catch (error: any) {
    console.error('❌ Error updateViajeStatus:', error);
    return { success: false, error: error.message };
  }
}

export async function startTrip(
  viajeId: string,
  trackingUrl: string,
  role: UserRole
): Promise<{ success: boolean; error?: string }> {
  if (role !== 'admin' && role !== 'administrativo') {
    return { success: false, error: 'No tienes permisos para realizar esta acción' };
  }

  try {
    const viajeRef = db.collection('viajes').doc(viajeId);
    const viajeDoc = await viajeRef.get();

    await viajeRef.update({
      estatus: 'Iniciando Ruta',
      cuentaEspejoUrl: trackingUrl,
      carrierId: PRIMARY_CARRIER_ID,
      fechaSalidaReal: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Buscar el email del cliente en la colección usuarios
    const clienteId = viajeDoc.data()?.clienteId as string | undefined;
    let clienteEmail: string | undefined;
    if (clienteId) {
      try {
        const usuarioDoc = await db.collection('usuarios').doc(clienteId).get();
        if (usuarioDoc.exists) {
          clienteEmail = usuarioDoc.data()?.email as string | undefined;
        }
      } catch {
        // no bloquear si falla el lookup
      }
    }

    // Notificación in-app al cliente
    if (clienteId) {
      await sendNotification(clienteId, {
        mensaje: `Tu carga ya está en camino — viaje ${viajeId}`,
        tipo: 'exito',
        viajeId,
      }).catch(() => {});
    }

    if (clienteEmail) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const viaje = viajeDoc.data() as any;
        await resend.emails.send({
          from: 'MORF Logistics <operaciones@morf.mx>',
          to: [clienteEmail],
          subject: `Tu carga ${viajeId} ya está en movimiento`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1e293b">
              <div style="background:linear-gradient(135deg,#7C3AED,#14B8A6);padding:24px;border-radius:12px;margin-bottom:24px;text-align:center">
                <h1 style="color:white;margin:0;font-size:22px">Tu carga está en camino 🚛</h1>
              </div>
              <p>Hola,</p>
              <p>El viaje <strong>${viajeId}</strong> (${viaje?.origen ?? ''} → ${viaje?.destino ?? ''}) ha iniciado su ruta.</p>
              <p><strong>Rastreo en tiempo real:</strong><br/>
                <a href="${trackingUrl}" style="color:#7C3AED">${trackingUrl}</a>
              </p>
              <p style="color:#64748b;font-size:12px;border-top:1px solid #e2e8f0;padding-top:16px;margin-top:24px">
                MORF Logistics Platform — Torre de Control
              </p>
            </div>`,
        });
      } catch {
        // notificación opcional: no romper el flujo si Resend falla
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error('❌ Error startTrip:', error);
    return { success: false, error: error.message || 'Error al iniciar el viaje' };
  }
}

export async function sendExpedienteToCarrier(
  viajeId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const doc = await db.collection('viajes').doc(viajeId).get();
    if (!doc.exists) return { success: false, error: 'Viaje no encontrado' };

    const viaje = { id: doc.id, ...doc.data() } as any;
    const cp = viaje.datosCartaPorte;

    const resend = new Resend(process.env.RESEND_API_KEY);

    const htmlBody = `
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: Arial, sans-serif; background: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
  .card { background: #fff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 32px; max-width: 640px; margin: 0 auto; }
  h1 { font-size: 20px; color: #7C3AED; margin: 0 0 4px; }
  .sub { font-size: 13px; color: #64748b; margin: 0 0 24px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8; margin: 24px 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  td { padding: 10px 12px; border-bottom: 1px solid #f1f5f9; }
  td:first-child { font-weight: 600; color: #475569; width: 45%; }
  td:last-child { color: #1e293b; }
  .badge { display: inline-block; background: #ede9fe; color: #7C3AED; font-size: 11px; font-weight: 700; padding: 2px 10px; border-radius: 99px; }
  .footer { margin-top: 32px; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 16px; }
</style>
</head>
<body>
<div class="card">
  <h1>Expediente de Embarque</h1>
  <p class="sub">Viaje <strong>${viajeId}</strong> — MORF Logistics Platform</p>

  <h2>Ruta</h2>
  <table>
    <tr><td>Origen</td><td>${viaje.origen ?? '—'}</td></tr>
    <tr><td>Destino</td><td>${viaje.destino ?? '—'}</td></tr>
    <tr><td>Contenedor</td><td>${viaje.contenedor ?? '—'}</td></tr>
    <tr><td>Configuración</td><td><span class="badge">${viaje.tipo ?? '—'}</span></td></tr>
    <tr><td>ETA</td><td>${viaje.eta ?? '—'}</td></tr>
  </table>

  ${cp ? `
  <h2>Datos Fiscales — Remitente (Origen)</h2>
  <table>
    <tr><td>Razón Social</td><td>${cp.origen?.razonSocial ?? '—'}</td></tr>
    <tr><td>RFC</td><td>${cp.origen?.rfc ?? '—'}</td></tr>
    <tr><td>Código Postal</td><td>${cp.origen?.cp ?? '—'}</td></tr>
  </table>

  <h2>Datos Fiscales — Destinatario</h2>
  <table>
    <tr><td>Razón Social</td><td>${cp.destino?.razonSocial ?? '—'}</td></tr>
    <tr><td>RFC</td><td>${cp.destino?.rfc ?? '—'}</td></tr>
    <tr><td>Código Postal</td><td>${cp.destino?.cp ?? '—'}</td></tr>
  </table>

  <h2>Mercancía</h2>
  <table>
    <tr><td>Descripción</td><td>${cp.carga?.descripcion ?? '—'}</td></tr>
    <tr><td>Peso Bruto Real</td><td>${cp.carga?.pesoBruto ?? '—'} TN</td></tr>
    <tr><td>Valor Declarado</td><td>$${(cp.carga?.valorDeclarado ?? 0).toLocaleString('es-MX')} MXN</td></tr>
    <tr><td>Venc. Días Libres</td><td>${cp.fechaVencimientoDiasLibres ?? '—'}</td></tr>
    ${cp.facturaFileName ? `<tr><td>Factura / Packing List</td><td>${cp.facturaFileName}</td></tr>` : ''}
  </table>
  ` : '<p style="color:#ef4444;font-size:13px;">⚠️ Instrucciones de embarque aún no recibidas del cliente.</p>'}

  <div class="footer">
    Este expediente fue generado automáticamente por la plataforma MORF Logistics.<br />
    Por favor no responder a este correo. Para dudas, contacte a operaciones@morf.mx
  </div>
</div>
</body>
</html>`;

    await resend.emails.send({
      from: 'MORF Logistics <operaciones@morf.mx>',
      to: ['operaciones@transportista.com'],
      subject: `[Expediente] Viaje ${viajeId} — ${viaje.origen ?? ''} → ${viaje.destino ?? ''}`,
      html: htmlBody,
    });

    await db.collection('viajes').doc(viajeId).update({
      expedienteEnviado: true,
      estatusExpediente: 'Expediente Enviado',
      expedienteEnviadoAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true };
  } catch (error: any) {
    console.error('❌ Error sendExpedienteToCarrier:', error);
    return { success: false, error: error.message || 'Error al enviar el expediente' };
  }
}

export interface Usuario {
  id: string;
  empresa: string;
  email: string;
  nombre: string;
  role: UserRole;
}

export async function createClienteDirecto(
  nombre: string,
  empresa: string,
  email: string,
  telefono?: string
): Promise<{ success: boolean; tempPassword?: string; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const rand = Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  const tempPassword = `Morf2026!${rand}`;

  try {
    const newUser = await admin.auth().createUser({
      email,
      password: tempPassword,
      displayName: nombre,
    });

    await db.collection('usuarios').doc(newUser.uid).set({
      nombre,
      empresa,
      email,
      telefono: telefono ?? '',
      role: 'cliente',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, tempPassword };
  } catch (error: any) {
    console.error('❌ Error createClienteDirecto:', error);
    return { success: false, error: error.message };
  }
}

export async function getUsuarios(): Promise<{ success: boolean; data?: Usuario[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  try {
    const snapshot = await db.collection('usuarios').get();
    const usuarios: Usuario[] = [];
    snapshot.forEach(doc => {
      const d = doc.data();
      usuarios.push({
        id: doc.id,
        empresa: d.empresa ?? '',
        email: d.email ?? '',
        nombre: d.nombre ?? '',
        role: (d.role ?? 'cliente') as UserRole,
      });
    });
    return { success: true, data: usuarios };
  } catch (error: any) {
    console.error('❌ Error getUsuarios:', error);
    return { success: false, error: error.message };
  }
}

export async function attachDocumentos(
  viajeId: string,
  cartaPorteUrl: string,
  cuentaEspejoUrl: string,
  role: UserRole
): Promise<{ success: boolean; error?: string }> {
  if (role !== 'admin' && role !== 'administrativo') {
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

// ═══════════════════════════════════════════
// BITÁCORA PERSISTENTE
// ═══════════════════════════════════════════

export async function addNotaViaje(
  viajeId: string,
  texto: string
): Promise<{ success: boolean; nota?: Nota; error?: string }> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;

  if (!uid || (role !== 'admin' && role !== 'administrativo')) {
    return { success: false, error: 'No autorizado' };
  }

  try {
    let autor = role === 'admin' ? 'Admin' : 'Administrativo';
    try {
      const userDoc = await db.collection('usuarios').doc(uid).get();
      if (userDoc.exists) autor = userDoc.data()?.nombre ?? autor;
    } catch { /* fallback al rol */ }

    const ref = await db.collection('viajes').doc(viajeId).collection('bitacora').add({
      texto: `[${autor}]: ${texto}`,
      autor,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const nota: Nota = { id: ref.id, texto: `[${autor}]: ${texto}`, autor, createdAt: new Date().toISOString() };
    return { success: true, nota };
  } catch (error: any) {
    console.error('❌ Error addNotaViaje:', error);
    return { success: false, error: error.message };
  }
}

export async function getNotasViaje(
  viajeId: string
): Promise<{ success: boolean; data?: Nota[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') {
    return { success: false, error: 'No autorizado' };
  }

  try {
    const snap = await db.collection('viajes').doc(viajeId).collection('bitacora')
      .orderBy('createdAt', 'desc').limit(50).get();

    const toISO = (v: any): string | null =>
      v && typeof v.toDate === 'function' ? v.toDate().toISOString() : null;

    const notas: Nota[] = snap.docs.map(d => ({
      id: d.id,
      texto: d.data().texto ?? '',
      autor: d.data().autor ?? '—',
      createdAt: toISO(d.data().createdAt),
    }));

    return { success: true, data: notas };
  } catch (error: any) {
    console.error('❌ Error getNotasViaje:', error);
    return { success: false, error: error.message };
  }
}

export async function reportarIncidente(
  viajeId: string,
  texto: string,
  estatus: string,
  eta: string,
  progreso: number
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') {
    return { success: false, error: 'No autorizado' };
  }

  try {
    const uid = cookieStore.get('user_uid')?.value;
    let autor = role === 'admin' ? 'Admin' : 'Administrativo';
    if (uid) {
      try {
        const userDoc = await db.collection('usuarios').doc(uid).get();
        if (userDoc.exists) autor = userDoc.data()?.nombre ?? autor;
      } catch { /* fallback al rol */ }
    }

    const viajeRef = db.collection('viajes').doc(viajeId);
    
    await Promise.all([
      viajeRef.collection('bitacora').add({
        texto: `🚨 INCIDENTE [${autor}]: ${texto}`,
        autor,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      }),
      viajeRef.update({
        estatus,
        eta,
        progreso: Math.min(100, Math.max(0, progreso)),
        alerta: texto,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
    ]);

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// PIPELINE B2B — LEADS DESDE FIRESTORE
// ═══════════════════════════════════════════

export async function getLeadsFromFirestore(): Promise<{ success: boolean; data?: LeadProspecto[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  try {
    const snap = await db.collection('leads_transporte')
      .where('botActive', '==', true)
      .orderBy('ultimaInteraccion', 'desc')
      .get();

    const leads: LeadProspecto[] = [];
    snap.forEach(doc => {
      const d = doc.data();
      if (d.clienteId) return; // ya vinculado a un cliente
      leads.push({
        firestoreId: doc.id,
        nombre: d.nombre ?? d.telefono ?? 'Sin nombre',
        empresa: d.empresa ?? 'Sin empresa',
        email: d.email ?? '',
        telefono: d.telefono ?? '',
        origen: d.origen ?? 'Por confirmar',
        destino: d.destino ?? 'Por confirmar',
        configuracion: d.config ?? d.configuracion ?? 'Sencillo',
        pesoTon: d.pesoTon ?? 0,
        tipoContenedor: d.tipoContenedor ?? 'Pendiente de asignación',
      });
    });

    return { success: true, data: leads };
  } catch (error: any) {
    console.error('❌ Error getLeadsFromFirestore:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// REPORTE DE CONVERSIÓN PIPELINE B2B
// ═══════════════════════════════════════════

export interface ConversionStats {
  totalLeads: number;
  convertidos: number;
  pendientes: number;
  tasaConversion: number;
  viajesEsteMes: number;
  utilidadProyectada: number;
}

export async function getConversionStats(): Promise<{ success: boolean; data?: ConversionStats; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [leadsSnap, viajesSnap] = await Promise.all([
      db.collection('leads_transporte').get(),
      db.collection('viajes').get(),
    ]);

    let totalLeads = 0;
    let convertidos = 0;

    leadsSnap.forEach(doc => {
      const d = doc.data();
      totalLeads++;
      if (d.clienteId) convertidos++;
    });

    // Count viajes created this month + sum utilidad proyectada (En Tránsito con comisionMorf)
    let viajesEsteMes = 0;
    let utilidadProyectada = 0;
    viajesSnap.forEach(doc => {
      const d = doc.data();
      const createdAt = d.createdAt?.toDate?.() as Date | undefined;
      if (createdAt && createdAt >= startOfMonth) viajesEsteMes++;
      if (d.estatus === 'En Tránsito' && typeof d.comisionMorf === 'number') {
        utilidadProyectada += d.comisionMorf;
      }
    });

    const pendientes = totalLeads - convertidos;
    const tasaConversion = totalLeads > 0 ? Math.round((convertidos / totalLeads) * 100) : 0;

    return {
      success: true,
      data: { totalLeads, convertidos, pendientes, tasaConversion, viajesEsteMes, utilidadProyectada },
    };
  } catch (error: any) {
    console.error('❌ Error getConversionStats:', error);
    return { success: false, error: error.message };
  }
}


// ═══════════════════════════════════════════
// CONCILIACIÓN DE COMISIONES
// ═══════════════════════════════════════════

export async function getViajesParaConciliacion(): Promise<{ success: boolean; data?: Viaje[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  try {
    const snap = await db.collection('viajes')
      .where('estatus', '==', 'Entregado')
      .where('estatusConciliacion', '==', 'pendiente')
      .get();
      
    const viajes: Viaje[] = [];
    snap.forEach(doc => viajes.push(serializeViaje(doc.id, doc.data())));
    
    return { success: true, data: viajes };
  } catch (error: any) {
    console.error('❌ Error getViajesParaConciliacion:', error);
    return { success: false, error: error.message };
  }
}

export async function marcarComisionesSolicitadas(viajesIds: string[]): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  if (!viajesIds || viajesIds.length === 0) return { success: true };

  try {
    const batch = db.batch();
    viajesIds.forEach(id => {
      const ref = db.collection('viajes').doc(id);
      batch.update(ref, {
        estatusConciliacion: 'solicitada',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    });
    await batch.commit();
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error marcarComisionesSolicitadas:', error);
    return { success: false, error: error.message };
  }
}

export interface NuevoViajeInput {
  clienteId: string;
  empresa: string;
  origen: string;
  destino: string;
  tipo: 'Full' | 'Sencillo';
  contenedor?: string;
  numeroBL?: string;
}

export async function crearViaje(input: NuevoViajeInput): Promise<{ success: boolean; viajeId?: string; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') {
    return { success: false, error: 'No autorizado' };
  }

  try {
    const viajeData = {
      clienteId: input.clienteId,
      empresa: input.empresa,
      origen: input.origen,
      destino: input.destino,
      tipo: input.tipo,
      contenedor: input.contenedor?.trim() || 'Por confirmar',
      numeroBL: input.numeroBL?.trim() || null,
      estatus: 'En asignación de unidad',
      progreso: 0,
      eta: 'Por confirmar',
      carrierId: PRIMARY_CARRIER_ID,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    const docRef = await db.collection('viajes').add(viajeData);

    // Notificar al cliente por email
    try {
      const usuarioDoc = await db.collection('usuarios').doc(input.clienteId).get();
      const clienteEmail = usuarioDoc.data()?.email as string | undefined;
      if (clienteEmail) {
        const resend = new Resend(process.env.RESEND_API_KEY);
        await resend.emails.send({
          from: 'MORF Logistics <operaciones@morf.mx>',
          to: [clienteEmail],
          subject: `Nuevo embarque disponible para aceptar — ${input.origen} → ${input.destino}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1e293b">
              <div style="background:linear-gradient(135deg,#7C3AED,#14B8A6);padding:24px;border-radius:12px;margin-bottom:24px;text-align:center">
                <h1 style="color:white;margin:0;font-size:20px">Nuevo Embarque Asignado</h1>
              </div>
              <p>Hola <strong>${input.empresa}</strong>,</p>
              <p>MORF Logistics ha generado un nuevo viaje a tu nombre. Por favor ingresa a tu portal para revisarlo y aceptarlo.</p>
              <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0">
                <tr><td style="padding:8px 0;color:#64748b;font-weight:600">Ruta</td><td style="font-weight:700;color:#7C3AED">${input.origen} → ${input.destino}</td></tr>
                <tr><td style="padding:8px 0;color:#64748b;font-weight:600">Configuración</td><td>${input.tipo}</td></tr>
                ${input.contenedor ? `<tr><td style="padding:8px 0;color:#64748b;font-weight:600">Contenedor</td><td>${input.contenedor}</td></tr>` : ''}
              </table>
              <p>Por favor ingresa al portal y sube tu documentación (factura, maniobras y datos de Carta Porte) para iniciar la operación.</p>
              <p style="color:#64748b;font-size:12px;border-top:1px solid #e2e8f0;padding-top:16px;margin-top:24px">MORF Logistics Platform</p>
            </div>`,
        });
      }
    } catch {
      // notificación no bloquea el flujo
    }

    // Notificación in-app al cliente
    await sendNotification(input.clienteId, {
      mensaje: `MORF Logistics creó un nuevo embarque para ti: ${input.origen} → ${input.destino}. Sube tu documentación para iniciar.`,
      tipo: 'info',
      viajeId: docRef.id,
    }).catch(() => {});

    console.log(`✅ Viaje creado: ${docRef.id} para cliente ${input.clienteId}`);
    return { success: true, viajeId: docRef.id };
  } catch (error: any) {
    console.error('❌ Error crearViaje:', error);
    return { success: false, error: error.message };
  }
}

export async function aceptarViaje(viajeId: string): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  if (!uid) return { success: false, error: 'No autenticado' };

  try {
    const viajeRef = db.collection('viajes').doc(viajeId);
    const viajeDoc = await viajeRef.get();
    if (!viajeDoc.exists) return { success: false, error: 'Viaje no encontrado' };

    const data = viajeDoc.data()!;
    if (data.clienteId !== uid) return { success: false, error: 'No tienes permisos sobre este viaje' };
    if (data.estatus !== 'Pendiente de Aceptación') return { success: false, error: 'El viaje no está pendiente de aceptación' };

    await viajeRef.update({
      estatus: 'Pendiente de Documentación',
      aceptadoPorCliente: true,
      aceptadoAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Notificar a operaciones
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const empresa = data.empresa ?? data.clienteId;
      await resend.emails.send({
        from: 'MORF Logistics <operaciones@morf.mx>',
        to: ['operaciones@morf.mx'],
        subject: `[Acción requerida] ${empresa} aceptó el viaje ${viajeId}`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1e293b">
            <h2 style="color:#7C3AED">Viaje Aceptado por Cliente</h2>
            <p><strong>${empresa}</strong> aceptó el viaje <code>${viajeId}</code> (${data.origen ?? ''} → ${data.destino ?? ''}).</p>
            <p>El cliente ahora tiene acceso para subir su documentación (factura, maniobras) y los datos de Carta Porte.</p>
            <p style="color:#64748b;font-size:12px;border-top:1px solid #e2e8f0;padding-top:16px">MORF Logistics Platform</p>
          </div>`,
      });
    } catch {
      // no bloquear
    }

    return { success: true };
  } catch (error: any) {
    console.error('❌ Error aceptarViaje:', error);
    return { success: false, error: error.message };
  }
}

export interface CitaTerminalInput {
  fecha: string;
  hora: string;
  direccion: string;
  notas?: string;
}

export async function asignarCitaTerminal(
  viajeId: string,
  cita: CitaTerminalInput
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') {
    return { success: false, error: 'No autorizado' };
  }

  try {
    const viajeRef = db.collection('viajes').doc(viajeId);
    const viajeDoc = await viajeRef.get();
    if (!viajeDoc.exists) return { success: false, error: 'Viaje no encontrado' };

    const data = viajeDoc.data()!;

    await viajeRef.update({
      citaTerminal: cita,
      estatus: 'Cita Asignada',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Notificar al cliente
    try {
      const clienteId = data.clienteId as string | undefined;
      if (clienteId) {
        const usuarioDoc = await db.collection('usuarios').doc(clienteId).get();
        const clienteEmail = usuarioDoc.data()?.email as string | undefined;
        if (clienteEmail) {
          const resend = new Resend(process.env.RESEND_API_KEY);
          await resend.emails.send({
            from: 'MORF Logistics <operaciones@morf.mx>',
            to: [clienteEmail],
            subject: `Cita de retiro asignada — ${data.origen ?? ''} → ${data.destino ?? ''}`,
            html: `
              <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1e293b">
                <div style="background:linear-gradient(135deg,#7C3AED,#14B8A6);padding:24px;border-radius:12px;margin-bottom:24px;text-align:center">
                  <h1 style="color:white;margin:0;font-size:20px">Cita de Retiro Asignada</h1>
                </div>
                <p>Se ha programado la cita de retiro en terminal para el viaje <strong>${viajeId}</strong>.</p>
                <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0">
                  <tr><td style="padding:10px 0;color:#64748b;font-weight:600;border-bottom:1px solid #f1f5f9">Fecha</td><td style="font-weight:700">${cita.fecha}</td></tr>
                  <tr><td style="padding:10px 0;color:#64748b;font-weight:600;border-bottom:1px solid #f1f5f9">Hora</td><td style="font-weight:700">${cita.hora}</td></tr>
                  <tr><td style="padding:10px 0;color:#64748b;font-weight:600;border-bottom:1px solid #f1f5f9">Dirección / Terminal</td><td>${cita.direccion}</td></tr>
                  ${cita.notas ? `<tr><td style="padding:10px 0;color:#64748b;font-weight:600">Notas</td><td>${cita.notas}</td></tr>` : ''}
                </table>
                <p style="color:#64748b;font-size:12px;border-top:1px solid #e2e8f0;padding-top:16px">MORF Logistics Platform</p>
              </div>`,
          });
        }
      }
    } catch {
      // no bloquear
    }

    return { success: true };
  } catch (error: any) {
    console.error('❌ Error asignarCitaTerminal:', error);
    return { success: false, error: error.message };
  }
}
