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

export interface DatosUnidad {
  placa: string;
  numeroEconomico?: string;
  tipoUnidad?: string;
  nombreChofer: string;
  telefonoChofer?: string;
}

export interface DatosAduanales {
  pedimento?: string;
  agenteAduanal?: string;
  tipoOperacion?: string;
  sellosFisicos?: string;
}

export interface RegistroETA {
  fechaCambio: string;
  etaAnterior: string;
  etaNueva: string;
  autor: string;
}

export interface DatosPago {
  estatusPago: string;
  metodoPago?: string;
  referenciaPago?: string;
  montoPagado?: number;
  fechaPago?: string | null;
}

export interface SeguroCarga {
  numeroPoliza: string;
  aseguradora: string;
  montoAsegurado: number;
  vigencia: string;
}

export interface FirmaEntrega {
  receptor: string;
  timestamp: string;
  confirmadoPorCliente: boolean;
}

export interface Viaje {
  // Financiero
  tarifaCotizada?: number;
  costoTransporte?: number;
  comisionMorf?: number;
  estatusConciliacion?: string;
  fechaCierreFinanciero?: string | null;
  ahorroGenerado?: number | null;
  costosDemoras?: number | null;
  costosAdicionales?: number | null;
  // Pago
  estatusPago?: string | null;
  metodoPago?: string | null;
  referenciaPago?: string | null;
  montoPagado?: number | null;
  fechaPago?: string | null;
  // Core
  id: string;
  carrierId?: string;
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
  // Documentos
  cartaPorteUrl?: string | null;
  podUrl?: string | null;
  cuentaEspejoUrl?: string | null;
  datosCartaPorte?: any;
  // Unidad y chofer
  unidad?: DatosUnidad | null;
  datosAduanales?: DatosAduanales | null;
  // ETA tracking
  etaOriginal?: string | null;
  historialETA?: RegistroETA[];
  duracionRealMinutos?: number | null;
  cumplioETA?: boolean | null;
  fechaEntregaReal?: string | null;
  // POD extendido
  podFotos?: string[];
  // Peso real vs. declarado
  pesoReal?: number | null;
  diferenciaPeso?: number | null;
  // Seguro de carga
  seguro?: SeguroCarga | null;
  // Intentos de entrega
  intentosEntrega?: number;
  motivoNoEntrega?: string | null;
  // NPS post-entrega
  calificacionCliente?: number | null;
  comentarioCliente?: string | null;
  // Documentos por tipo de operación
  documentosRecibidos?: string[];
  // Dwell time en terminal
  fechaArriboTerminal?: string | null;
  fechaSalidaTerminal?: string | null;
  dwellTimeHoras?: number | null;
  // KM y costo por KM
  kmRuta?: number | null;
  costoPorKm?: number | null;
  // P&L real por viaje
  margenReal?: number | null;
  margenRealPct?: number | null;
  // Firma de entrega por cliente
  firmaEntrega?: FirmaEntrega | null;
  // Otros
  aceptadoPorCliente?: boolean;
  citaTerminal?: CitaTerminal | null;
  createdAt?: string | null;
  fechaSalidaReal?: string | null;
}

// Convierte Firestore Timestamps a ISO string para poder serializar al cliente
function serializeViaje(id: string, data: Record<string, any>): Viaje {
  const toISO = (v: any): string | null =>
    v && typeof v.toDate === 'function' ? v.toDate().toISOString() : (typeof v === 'string' ? v : null);

  const historialETA: RegistroETA[] = Array.isArray(data.historialETA)
    ? data.historialETA.map((h: any) => ({
        fechaCambio: h.fechaCambio ?? '',
        etaAnterior: h.etaAnterior ?? '',
        etaNueva: h.etaNueva ?? '',
        autor: h.autor ?? '',
      }))
    : [];

  return {
    id,
    carrierId: data.carrierId ?? undefined,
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
    fechaEntregaReal: toISO(data.fechaEntregaReal),
    // Financiero
    tarifaCotizada: data.tarifaCotizada,
    costoTransporte: data.costoTransporte,
    comisionMorf: data.comisionMorf,
    ahorroGenerado: data.ahorroGenerado ?? null,
    costosDemoras: data.costosDemoras ?? null,
    costosAdicionales: data.costosAdicionales ?? null,
    estatusConciliacion: data.estatusConciliacion,
    fechaCierreFinanciero: toISO(data.fechaCierreFinanciero),
    // Pago
    estatusPago: data.estatusPago ?? null,
    metodoPago: data.metodoPago ?? null,
    referenciaPago: data.referenciaPago ?? null,
    montoPagado: data.montoPagado ?? null,
    fechaPago: toISO(data.fechaPago),
    // Unidad y chofer
    unidad: data.unidad ?? null,
    datosAduanales: data.datosAduanales ?? null,
    // ETA tracking
    etaOriginal: data.etaOriginal ?? null,
    historialETA,
    duracionRealMinutos: data.duracionRealMinutos ?? null,
    cumplioETA: data.cumplioETA ?? null,
    // POD
    podFotos: Array.isArray(data.podFotos) ? data.podFotos : [],
    // Peso
    pesoReal: data.pesoReal ?? null,
    diferenciaPeso: data.diferenciaPeso ?? null,
    // Seguro
    seguro: data.seguro ?? null,
    // Intentos entrega
    intentosEntrega: data.intentosEntrega ?? 0,
    motivoNoEntrega: data.motivoNoEntrega ?? null,
    // NPS
    calificacionCliente: data.calificacionCliente ?? null,
    comentarioCliente: data.comentarioCliente ?? null,
    // Documentos
    documentosRecibidos: Array.isArray(data.documentosRecibidos) ? data.documentosRecibidos : [],
    // Dwell time
    fechaArriboTerminal: toISO(data.fechaArriboTerminal),
    fechaSalidaTerminal: toISO(data.fechaSalidaTerminal),
    dwellTimeHoras: data.dwellTimeHoras ?? null,
    // KM
    kmRuta: data.kmRuta ?? null,
    costoPorKm: data.costoPorKm ?? null,
    // P&L
    margenReal: data.margenReal ?? null,
    margenRealPct: data.margenRealPct ?? null,
    // Firma entrega
    firmaEntrega: data.firmaEntrega ?? null,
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

    // Trackear cambio de ETA si es diferente al valor actual
    const viajeSnapshotForETA = await db.collection('viajes').doc(viajeId).get();
    const viajeDataForETA = viajeSnapshotForETA.data();
    if (viajeDataForETA) {
      const etaActual = viajeDataForETA.eta ?? '';
      if (!viajeDataForETA.etaOriginal && eta && eta !== 'Por confirmar') {
        update.etaOriginal = eta;
      }
      if (etaActual && eta && etaActual !== eta && etaActual !== 'Por confirmar') {
        const entrada: Record<string, string> = {
          fechaCambio: new Date().toISOString(),
          etaAnterior: etaActual,
          etaNueva: eta,
          autor: role,
        };
        update.historialETA = admin.firestore.FieldValue.arrayUnion(entrada);
      }
      // Dwell time: cuando el viaje llega a "Liberado" calcular horas desde arriboTerminal
      if (nuevoEstatus === 'Liberado') {
        const arriboMs = viajeDataForETA.fechaArriboTerminal?.toDate?.()?.getTime?.();
        if (arriboMs) {
          update.dwellTimeHoras = Math.round((Date.now() - arriboMs) / 3600000 * 10) / 10;
          update.fechaSalidaTerminal = admin.firestore.FieldValue.serverTimestamp();
        }
      }
    }

    if (nuevoEstatus === 'Entregado') {
      const viajeDoc = viajeSnapshotForETA;
      if (viajeDoc.exists) {
        const data = viajeDoc.data();
        const ahora = Date.now();
        update.fechaEntregaReal = admin.firestore.FieldValue.serverTimestamp();

        // Duración real: fechaSalidaReal → ahora
        const fechaSalida = data?.fechaSalidaReal?.toDate?.()?.getTime?.();
        if (fechaSalida) {
          update.duracionRealMinutos = Math.round((ahora - fechaSalida) / 60000);
        }

        // Cumplimiento de ETA (tolerancia 2 horas)
        const etaRef = data?.etaOriginal ?? eta;
        if (etaRef && etaRef !== 'Por confirmar') {
          const etaMs = new Date(etaRef).getTime();
          update.cumplioETA = ahora <= etaMs + 1000 * 60 * 60 * 2;
        }

        // Score de transportista
        if (data?.carrierId && update.cumplioETA !== undefined) {
          try {
            const carrierRef = db.collection('transportistas').doc(data.carrierId);
            await db.runTransaction(async (t) => {
              const carrierDoc = await t.get(carrierRef);
              if (carrierDoc.exists) {
                const cdata = carrierDoc.data()!;
                const total = (cdata.total_viajes || 0) + 1;
                const atiempo = (cdata.viajes_a_tiempo || 0) + (update.cumplioETA ? 1 : 0);
                const rating = Number(((atiempo / total) * 5).toFixed(1));
                t.update(carrierRef, { total_viajes: total, viajes_a_tiempo: atiempo, rating_promedio: rating });
              } else {
                t.set(carrierRef, {
                  nombre: data.carrierId,
                  total_viajes: 1,
                  viajes_a_tiempo: update.cumplioETA ? 1 : 0,
                  rating_promedio: update.cumplioETA ? 5 : 0,
                });
              }
            });
          } catch(e) { console.error('Error calificacion transportista', e); }
        }

        // Ahorro por días libres
        const fechaVencimiento = data?.datosCartaPorte?.fechaVencimientoDiasLibres;
        if (fechaVencimiento) {
          const vencimiento = new Date(fechaVencimiento).getTime();
          const diffMs = vencimiento - ahora;
          const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
          update.ahorroGenerado = dias > 0 ? dias * 3500 : 0;
        }

        if (tarifaCotizada !== undefined) update.tarifaCotizada = tarifaCotizada;
        if (costoTransporte !== undefined) update.costoTransporte = costoTransporte;
        const tarifa = tarifaCotizada ?? data?.tarifaCotizada ?? 0;
        const costo = costoTransporte ?? data?.costoTransporte ?? 0;
        update.comisionMorf = tarifa - costo;
        const demOrig = data?.costosDemoras ?? 0;
        const adiOrig = data?.costosAdicionales ?? 0;
        update.margenReal = tarifa - costo - demOrig - adiOrig;
        update.margenRealPct = tarifa > 0 ? Math.round(((tarifa - costo - demOrig - adiOrig) / tarifa) * 1000) / 10 : null;
        update.fechaCierreFinanciero = admin.firestore.FieldValue.serverTimestamp();
        update.estatusConciliacion = 'pendiente';
        update.estatusPago = 'Pendiente';
        // Costo por KM
        const km = data?.kmRuta;
        if (km && km > 0 && costo > 0) {
          update.costoPorKm = Math.round((costo / km) * 100) / 100;
        }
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
            'Documentación Recibida': `Recibimos tu documentación para el viaje ${viajeId}. Estamos coordinando el despacho.`,
            'Cita Registrada': `Cita de terminal registrada para el viaje ${viajeId}. Te notificaremos cuando el contenedor sea cargado.`,
            'En espera de carga': `Tu contenedor está en terminal esperando carga — viaje ${viajeId}.`,
            'Cargado': `✅ Tu contenedor ha sido cargado en terminal — viaje ${viajeId}.`,
            'Camino a Recinto Fiscal': `Tu contenedor está camino al recinto fiscal para despacho aduanero — viaje ${viajeId}.`,
            'Liberado': `🎉 Tu contenedor fue liberado por aduana — viaje ${viajeId}. El transporte iniciará en breve.`,
            'Iniciando Ruta': `🚛 Tu carga ya está en camino — viaje ${viajeId}.`,
            'Excepción de Entrega': `⚠️ Excepción en la entrega del viaje ${viajeId}. El equipo de MORF está atendiendo la situación.`,
            'Entregado': `✅ Entrega confirmada para el viaje ${viajeId}. Por favor confirma la recepción en tu portal.`,
            'Cancelado': `El viaje ${viajeId} ha sido cancelado. Contacta a MORF Logistics para más información.`,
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

    const etaActual = viajeDoc.data()?.eta ?? '';
    const updateData: Record<string, any> = {
      estatus: 'Iniciando Ruta',
      cuentaEspejoUrl: trackingUrl,
      carrierId: PRIMARY_CARRIER_ID,
      fechaSalidaReal: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    // Guardar ETA original si aún no existe
    if (!viajeDoc.data()?.etaOriginal && etaActual && etaActual !== 'Por confirmar') {
      updateData.etaOriginal = etaActual;
    }
    await viajeRef.update(updateData);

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
  telefono?: string;
  diasPromedioPago?: number | null;
  totalPagos?: number | null;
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
        telefono: d.telefono ?? undefined,
        diasPromedioPago: d.diasPromedioPago ?? null,
        totalPagos: d.totalPagos ?? null,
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

export async function reportTripException(
  viajeId: string,
  razon: string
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
      } catch { /* fallback */ }
    }

    const viajeRef = db.collection('viajes').doc(viajeId);
    
    const textoIncidencia = `EXCEPCIÓN DE ENTREGA: ${razon}`;
    
    await Promise.all([
      viajeRef.collection('bitacora').add({
        texto: `🚨 INCIDENTE [${autor}]: ${textoIncidencia}`,
        autor,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      }),
      viajeRef.update({
        estatus: 'Excepción de Entrega',
        alerta: textoIncidencia,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
    ]);

    return { success: true };
  } catch (error: any) {
    console.error('❌ Error reportTripException:', error);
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

// ═══════════════════════════════════════════
// DESPACHO — UNIDAD, CHOFER Y ADUANAS
// ═══════════════════════════════════════════

export async function registrarDatosDespacho(
  viajeId: string,
  unidad: DatosUnidad,
  datosAduanales: DatosAduanales
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') {
    return { success: false, error: 'No autorizado' };
  }
  try {
    await db.collection('viajes').doc(viajeId).update({
      unidad,
      datosAduanales,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error registrarDatosDespacho:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// INCIDENTE ESTRUCTURADO
// ═══════════════════════════════════════════

export async function registrarIncidenteEstructurado(
  viajeId: string,
  tipo: string,
  descripcion: string,
  minutosRetraso: number,
  etaActual: string,
  progreso: number
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  const uid = cookieStore.get('user_uid')?.value;
  if (role !== 'admin' && role !== 'administrativo') {
    return { success: false, error: 'No autorizado' };
  }
  try {
    let autor = role === 'admin' ? 'Admin' : 'Administrativo';
    if (uid) {
      try {
        const userDoc = await db.collection('usuarios').doc(uid).get();
        if (userDoc.exists) autor = userDoc.data()?.nombre ?? autor;
      } catch { /* fallback */ }
    }

    const textoCompleto = `[${tipo}] ${descripcion}${minutosRetraso > 0 ? ` — Retraso estimado: ${minutosRetraso} min` : ''}`;
    const viajeRef = db.collection('viajes').doc(viajeId);

    // Ajustar ETA si hay retraso
    let nuevaEta = etaActual;
    if (minutosRetraso > 0 && etaActual && etaActual !== 'Por confirmar') {
      const etaMs = new Date(etaActual).getTime();
      if (!isNaN(etaMs)) {
        nuevaEta = new Date(etaMs + minutosRetraso * 60000).toISOString();
      }
    }

    await Promise.all([
      viajeRef.collection('bitacora').add({
        texto: `🚨 INCIDENTE [${autor}]: ${textoCompleto}`,
        autor,
        tipoIncidente: tipo,
        minutosRetraso,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      }),
      viajeRef.update({
        alerta: textoCompleto,
        eta: nuevaEta,
        progreso: Math.min(100, Math.max(0, progreso)),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }),
    ]);
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error registrarIncidenteEstructurado:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// CICLO DE PAGO
// ═══════════════════════════════════════════

export async function actualizarPago(
  viajeId: string,
  datos: DatosPago
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  try {
    const update: Record<string, any> = {
      estatusPago: datos.estatusPago,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    if (datos.metodoPago !== undefined) update.metodoPago = datos.metodoPago;
    if (datos.referenciaPago !== undefined) update.referenciaPago = datos.referenciaPago;
    if (datos.montoPagado !== undefined) update.montoPagado = datos.montoPagado;
    if (datos.fechaPago !== undefined) update.fechaPago = datos.fechaPago;

    if (datos.estatusPago === 'Pagado') {
      update.estatusConciliacion = 'pagada';
    }

    await db.collection('viajes').doc(viajeId).update(update);

    // Actualizar score de comportamiento de pago del cliente
    if (datos.estatusPago === 'Pagado' && datos.fechaPago) {
      try {
        const viajeDoc = await db.collection('viajes').doc(viajeId).get();
        const clienteId = viajeDoc.data()?.clienteId as string | undefined;
        const cierreTs = viajeDoc.data()?.fechaCierreFinanciero?.toDate?.() as Date | undefined;
        if (clienteId && cierreTs) {
          const diasPago = Math.round(
            (new Date(datos.fechaPago).getTime() - cierreTs.getTime()) / 86400000
          );
          await actualizarScoreCliente(clienteId, Math.max(0, diasPago));
        }
      } catch { /* no bloquear */ }
    }

    return { success: true };
  } catch (error: any) {
    console.error('❌ Error actualizarPago:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// COSTOS ADICIONALES Y DEMORAS
// ═══════════════════════════════════════════

export async function actualizarCostosAdicionales(
  viajeId: string,
  costosDemoras: number,
  costosAdicionales: number
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  try {
    const viajeDoc = await db.collection('viajes').doc(viajeId).get();
    const data = viajeDoc.data();
    const tarifa = data?.tarifaCotizada ?? 0;
    const costo = data?.costoTransporte ?? 0;
    const comision = tarifa - costo - costosDemoras - costosAdicionales;

    await db.collection('viajes').doc(viajeId).update({
      costosDemoras,
      costosAdicionales,
      comisionMorf: comision,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error actualizarCostosAdicionales:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// POD — PRUEBA DE ENTREGA
// ═══════════════════════════════════════════

export async function registrarPOD(
  viajeId: string,
  podUrl: string
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') {
    return { success: false, error: 'No autorizado' };
  }
  try {
    await db.collection('viajes').doc(viajeId).update({
      podUrl,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error registrarPOD:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// POD FOTOS (array)
// ═══════════════════════════════════════════

export async function agregarFotoPOD(
  viajeId: string,
  fotoUrl: string
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };
  try {
    await db.collection('viajes').doc(viajeId).update({
      podFotos: admin.firestore.FieldValue.arrayUnion(fotoUrl),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function eliminarFotoPOD(
  viajeId: string,
  fotoUrl: string
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };
  try {
    await db.collection('viajes').doc(viajeId).update({
      podFotos: admin.firestore.FieldValue.arrayRemove(fotoUrl),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// PESO REAL VS. DECLARADO
// ═══════════════════════════════════════════

export async function actualizarPesoReal(
  viajeId: string,
  pesoReal: number
): Promise<{ success: boolean; diferenciaPeso?: number; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };
  try {
    const doc = await db.collection('viajes').doc(viajeId).get();
    const pesoDeclarado = doc.data()?.datosCartaPorte?.carga?.pesoBruto ?? 0;
    const diferenciaPeso = pesoReal - pesoDeclarado;
    await db.collection('viajes').doc(viajeId).update({
      pesoReal,
      diferenciaPeso,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true, diferenciaPeso };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// SEGURO DE CARGA
// ═══════════════════════════════════════════

export async function actualizarSeguro(
  viajeId: string,
  seguro: SeguroCarga
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };
  try {
    await db.collection('viajes').doc(viajeId).update({
      seguro,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// INTENTOS DE ENTREGA
// ═══════════════════════════════════════════

export async function registrarIntentoEntrega(
  viajeId: string,
  motivo: string
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  const uid = cookieStore.get('user_uid')?.value;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };
  try {
    let autor = role === 'admin' ? 'Admin' : 'Administrativo';
    if (uid) {
      try {
        const u = await db.collection('usuarios').doc(uid).get();
        if (u.exists) autor = u.data()?.nombre ?? autor;
      } catch { /* fallback */ }
    }
    const viajeRef = db.collection('viajes').doc(viajeId);
    await Promise.all([
      viajeRef.update({
        intentosEntrega: admin.firestore.FieldValue.increment(1),
        motivoNoEntrega: motivo,
        estatus: 'Excepción de Entrega',
        alerta: `Intento fallido: ${motivo}`,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }),
      viajeRef.collection('bitacora').add({
        texto: `📦 INTENTO FALLIDO [${autor}]: ${motivo}`,
        autor,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      }),
    ]);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// NPS POST-ENTREGA (cliente)
// ═══════════════════════════════════════════

export async function submitNPS(
  viajeId: string,
  calificacion: number,
  comentario?: string
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (!uid || role !== 'cliente') return { success: false, error: 'No autorizado' };
  try {
    const viajeDoc = await db.collection('viajes').doc(viajeId).get();
    if (!viajeDoc.exists || viajeDoc.data()?.clienteId !== uid) {
      return { success: false, error: 'No autorizado para este viaje' };
    }
    await db.collection('viajes').doc(viajeId).update({
      calificacionCliente: Math.min(5, Math.max(1, calificacion)),
      comentarioCliente: comentario ?? null,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// DOCUMENTOS POR TIPO DE OPERACIÓN
// ═══════════════════════════════════════════

export async function toggleDocumentoRecibido(
  viajeId: string,
  documento: string,
  recibido: boolean
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };
  try {
    await db.collection('viajes').doc(viajeId).update({
      documentosRecibidos: recibido
        ? admin.firestore.FieldValue.arrayUnion(documento)
        : admin.firestore.FieldValue.arrayRemove(documento),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// DWELL TIME — ARRIBO A TERMINAL
// ═══════════════════════════════════════════

export async function registrarArriboTerminal(
  viajeId: string
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };
  try {
    await db.collection('viajes').doc(viajeId).update({
      fechaArriboTerminal: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// KM DE RUTA
// ═══════════════════════════════════════════

export async function actualizarKmRuta(
  viajeId: string,
  kmRuta: number
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };
  try {
    const doc = await db.collection('viajes').doc(viajeId).get();
    const costo = doc.data()?.costoTransporte ?? 0;
    const costoPorKm = kmRuta > 0 && costo > 0
      ? Math.round((costo / kmRuta) * 100) / 100
      : null;
    await db.collection('viajes').doc(viajeId).update({
      kmRuta,
      ...(costoPorKm !== null ? { costoPorKm } : {}),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// SCORE CLIENTE — actualiza diasPromedioPago en usuarios
// ═══════════════════════════════════════════

// ═══════════════════════════════════════════
// NPS STATS (admin)
// ═══════════════════════════════════════════

export interface NPSClienteStat {
  clienteId: string;
  empresa: string;
  totalCalificados: number;
  promedioNPS: number;
}

export async function getNPSStats(): Promise<{ success: boolean; data?: NPSClienteStat[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  try {
    const snap = await db.collection('viajes')
      .where('estatus', '==', 'Entregado')
      .get();

    const map: Record<string, { empresa: string; sum: number; count: number }> = {};
    snap.forEach(doc => {
      const d = doc.data();
      if (typeof d.calificacionCliente !== 'number') return;
      const cid = d.clienteId as string;
      if (!map[cid]) map[cid] = { empresa: d.empresa ?? cid, sum: 0, count: 0 };
      map[cid].sum += d.calificacionCliente;
      map[cid].count += 1;
    });

    const data: NPSClienteStat[] = Object.entries(map).map(([clienteId, v]) => ({
      clienteId,
      empresa: v.empresa,
      totalCalificados: v.count,
      promedioNPS: Math.round((v.sum / v.count) * 10) / 10,
    }));

    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function actualizarScoreCliente(
  clienteId: string,
  diasPago: number
): Promise<void> {
  try {
    const usuarioRef = db.collection('usuarios').doc(clienteId);
    await db.runTransaction(async (t) => {
      const doc = await t.get(usuarioRef);
      if (!doc.exists) return;
      const data = doc.data()!;
      const totalPagos = (data.totalPagos ?? 0) + 1;
      const sumaDias = (data.sumaDiasPago ?? 0) + diasPago;
      const diasPromedioPago = Math.round(sumaDias / totalPagos);
      t.update(usuarioRef, { totalPagos, sumaDiasPago: sumaDias, diasPromedioPago });
    });
  } catch (e) {
    console.error('Error actualizarScoreCliente:', e);
  }
}

// ═══════════════════════════════════════════
// KPI STATS (admin)
// ═══════════════════════════════════════════

export interface KPIStats {
  totalViajes: number;
  totalEntregados: number;
  totalActivos: number;
  etaCumplidas: number;
  etaTotal: number;
  pctETACumplida: number;
  dwellTimePromedio: number | null;
  npsPromedio: number | null;
  npsTotal: number;
  npsDistribucion: number[];
  margenPromedioMXN: number | null;
  margenPromedioPct: number | null;
  totalComisionMorf: number;
  costoPorKmPromedio: number | null;
  totalIntentosFallidos: number;
  viajesPorMes: { mes: string; total: number; entregados: number }[];
}

export async function getKPIStats(): Promise<{ success: boolean; data?: KPIStats; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  try {
    const snap = await db.collection('viajes').get();
    const now = new Date();

    let totalViajes = 0;
    let totalEntregados = 0;
    let totalActivos = 0;
    let etaCumplidas = 0;
    let etaTotal = 0;
    let dwellSum = 0;
    let dwellCount = 0;
    let npsSum = 0;
    let npsTotal = 0;
    const npsDistribucion = [0, 0, 0, 0, 0];
    let margenSum = 0;
    let margenPctSum = 0;
    let margenCount = 0;
    let totalComisionMorf = 0;
    let kmSum = 0;
    let kmCount = 0;
    let totalIntentosFallidos = 0;
    const viajesPorMesMap: Record<string, { total: number; entregados: number }> = {};

    snap.forEach(doc => {
      const d = doc.data();
      totalViajes++;

      if (d.estatus === 'Entregado') {
        totalEntregados++;
      } else if (d.estatus !== 'Cancelado') {
        totalActivos++;
      }

      if (typeof d.cumplioETA === 'boolean') {
        etaTotal++;
        if (d.cumplioETA) etaCumplidas++;
      }

      if (typeof d.dwellTimeHoras === 'number') {
        dwellSum += d.dwellTimeHoras;
        dwellCount++;
      }

      if (typeof d.calificacionCliente === 'number') {
        npsSum += d.calificacionCliente;
        npsTotal++;
        npsDistribucion[d.calificacionCliente - 1]++;
      }

      if (typeof d.margenReal === 'number') {
        margenSum += d.margenReal;
        margenCount++;
      }
      if (typeof d.margenRealPct === 'number') {
        margenPctSum += d.margenRealPct;
      }

      if (typeof d.comisionMorf === 'number') {
        totalComisionMorf += d.comisionMorf;
      }

      if (typeof d.costoPorKm === 'number') {
        kmSum += d.costoPorKm;
        kmCount++;
      }

      if (typeof d.intentosEntrega === 'number' && d.intentosEntrega > 0) {
        totalIntentosFallidos += d.intentosEntrega;
      }

      // Agregar a meses (últimos 6 meses)
      const createdAt: Date | undefined = d.createdAt?.toDate?.();
      if (createdAt) {
        const diff = (now.getFullYear() - createdAt.getFullYear()) * 12 + (now.getMonth() - createdAt.getMonth());
        if (diff >= 0 && diff < 6) {
          const mesKey = createdAt.toLocaleDateString('es-MX', { month: 'short', year: '2-digit' });
          if (!viajesPorMesMap[mesKey]) viajesPorMesMap[mesKey] = { total: 0, entregados: 0 };
          viajesPorMesMap[mesKey].total++;
          if (d.estatus === 'Entregado') viajesPorMesMap[mesKey].entregados++;
        }
      }
    });

    const viajesPorMes = Object.entries(viajesPorMesMap)
      .map(([mes, v]) => ({ mes, total: v.total, entregados: v.entregados }))
      .reverse();

    return {
      success: true,
      data: {
        totalViajes,
        totalEntregados,
        totalActivos,
        etaCumplidas,
        etaTotal,
        pctETACumplida: etaTotal > 0 ? Math.round((etaCumplidas / etaTotal) * 100) : 0,
        dwellTimePromedio: dwellCount > 0 ? Math.round((dwellSum / dwellCount) * 10) / 10 : null,
        npsPromedio: npsTotal > 0 ? Math.round((npsSum / npsTotal) * 10) / 10 : null,
        npsTotal,
        npsDistribucion,
        margenPromedioMXN: margenCount > 0 ? Math.round(margenSum / margenCount) : null,
        margenPromedioPct: margenCount > 0 ? Math.round((margenPctSum / margenCount) * 10) / 10 : null,
        totalComisionMorf: Math.round(totalComisionMorf),
        costoPorKmPromedio: kmCount > 0 ? Math.round((kmSum / kmCount) * 100) / 100 : null,
        totalIntentosFallidos,
        viajesPorMes,
      },
    };
  } catch (error: any) {
    console.error('❌ Error getKPIStats:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// ALERTA DE INACTIVIDAD DE VIAJES
// ═══════════════════════════════════════════

const INACTIVITY_THRESHOLDS: Record<string, number> = {
  'Cita Registrada': 24,
  'En espera de carga': 12,
  'Cargado': 8,
  'Camino a Recinto Fiscal': 8,
  'Liberado': 6,
  'Iniciando Ruta': 4,
  'Excepción de Entrega': 2,
};

export interface ViajeInactivo {
  id: string;
  empresa: string;
  estatus: string;
  horasSinActualizar: number;
  umbralHoras: number;
}

export async function checkViajesInactivos(): Promise<{ success: boolean; data?: ViajeInactivo[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };

  try {
    const statusesToCheck = Object.keys(INACTIVITY_THRESHOLDS);
    const snap = await db.collection('viajes')
      .where('estatus', 'in', statusesToCheck)
      .get();

    const now = Date.now();
    const inactivos: ViajeInactivo[] = [];

    snap.forEach(doc => {
      const d = doc.data();
      const updatedAt = d.updatedAt?.toDate?.()?.getTime?.() ?? d.createdAt?.toDate?.()?.getTime?.() ?? 0;
      if (!updatedAt) return;

      const horasSin = Math.round(((now - updatedAt) / 3600000) * 10) / 10;
      const umbral = INACTIVITY_THRESHOLDS[d.estatus] ?? 24;

      if (horasSin >= umbral) {
        inactivos.push({
          id: doc.id,
          empresa: d.empresa ?? d.clienteId ?? '—',
          estatus: d.estatus,
          horasSinActualizar: horasSin,
          umbralHoras: umbral,
        });
      }
    });

    return { success: true, data: inactivos };
  } catch (error: any) {
    console.error('❌ Error checkViajesInactivos:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// PLANTILLAS DE VIAJE
// ═══════════════════════════════════════════

export interface PlantillaViaje {
  id: string;
  nombre: string;
  clienteId: string;
  empresa: string;
  origen: string;
  destino: string;
  tipo: 'Full' | 'Sencillo';
}

export async function guardarPlantilla(
  plantilla: Omit<PlantillaViaje, 'id'>
): Promise<{ success: boolean; id?: string; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };

  try {
    const ref = await db.collection('plantillas_viaje').add({
      ...plantilla,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true, id: ref.id };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getPlantillas(): Promise<{ success: boolean; data?: PlantillaViaje[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };

  try {
    const snap = await db.collection('plantillas_viaje').orderBy('createdAt', 'desc').get();
    const data: PlantillaViaje[] = snap.docs.map(doc => {
      const d = doc.data();
      return {
        id: doc.id,
        nombre: d.nombre ?? '',
        clienteId: d.clienteId ?? '',
        empresa: d.empresa ?? '',
        origen: d.origen ?? '',
        destino: d.destino ?? '',
        tipo: d.tipo ?? 'Sencillo',
      };
    });
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function eliminarPlantilla(id: string): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin' && role !== 'administrativo') return { success: false, error: 'No autorizado' };

  try {
    await db.collection('plantillas_viaje').doc(id).delete();
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
// CONFIRMACIÓN DE RECEPCIÓN (cliente)
// ═══════════════════════════════════════════

export async function confirmarRecepcion(
  viajeId: string,
  receptor: string
): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const uid = cookieStore.get('user_uid')?.value;
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (!uid || role !== 'cliente') return { success: false, error: 'No autorizado' };

  try {
    const viajeDoc = await db.collection('viajes').doc(viajeId).get();
    if (!viajeDoc.exists) return { success: false, error: 'Viaje no encontrado' };
    if (viajeDoc.data()?.clienteId !== uid) return { success: false, error: 'No autorizado' };
    if (viajeDoc.data()?.estatus !== 'Entregado') return { success: false, error: 'El viaje aún no está marcado como entregado' };

    const firma: FirmaEntrega = {
      receptor: receptor.trim(),
      timestamp: new Date().toISOString(),
      confirmadoPorCliente: true,
    };

    await db.collection('viajes').doc(viajeId).update({
      firmaEntrega: firma,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Notificar a admins
    await notifyAdmins({
      mensaje: `Cliente confirmó recepción del viaje ${viajeId}. Receptor: ${receptor.trim()}`,
      tipo: 'exito',
      viajeId,
    }).catch(() => {});

    return { success: true };
  } catch (error: any) {
    console.error('❌ Error confirmarRecepcion:', error);
    return { success: false, error: error.message };
  }
}

export interface PortalOrderPayload {
  cotizacion: {
    origen: string;
    destino: string;
    peso: number;
    configuracion: string;
    precio: number;
    puerto: string;
    terminal: string;
  };
  cartaPorte: {
    remitente: { razonSocial: string; rfc: string; cp: string; direccion: string };
    destinatario: { razonSocial: string; rfc: string; cp: string; direccion: string };
    mercancia: { descripcion: string; valor: string };
  };
  pago: {
    metodo: string;
    referencia: string;
    montoPagado: number;
  };
  clienteId?: string; // Podría no estar logueado
}

export async function createViajeFromPortal(
  payload: PortalOrderPayload
): Promise<{ success: boolean; viajeId?: string; error?: string }> {
  try {
    const db = admin.firestore();
    
    // 1. Crear el viaje con la información estructurada
    const viajeData: any = {
      clienteId: payload.clienteId || 'GUEST_PORTAL',
      empresa: payload.cartaPorte.remitente.razonSocial || 'Cliente Portal V2',
      origen: payload.cotizacion.origen,
      destino: payload.cotizacion.destino,
      tipo: payload.cotizacion.configuracion === 'full' ? 'Full' : 'Sencillo',
      contenedor: 'Por asignar',
      estatus: 'Documentación Recibida',
      progreso: 0,
      eta: 'Por confirmar',
      carrierId: PRIMARY_CARRIER_ID,
      tarifaCotizada: payload.cotizacion.precio,
      alerta: `✅ Pago de $${payload.pago.montoPagado} recibido vía ${payload.pago.metodo}`,
      
      datosCartaPorte: {
        origen: payload.cartaPorte.remitente,
        destino: payload.cartaPorte.destinatario,
        mercancia: payload.cartaPorte.mercancia
      },
      
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    const docRef = await db.collection('viajes').add(viajeData);

    // 2. Crear entrada en la bitácora
    await docRef.collection('bitacora').add({
      texto: `✅ Viaje creado automáticamente desde el Portal de Clientes. Referencia de pago: ${payload.pago.referencia}.`,
      autor: 'Sistema Portal',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, viajeId: docRef.id };
  } catch (error: any) {
    console.error('❌ Error createViajeFromPortal:', error);
    return { success: false, error: error.message };
  }
}
