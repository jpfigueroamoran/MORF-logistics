import { Client, LocalAuth } from 'whatsapp-web.js';
import qrcode from 'qrcode-terminal';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as admin from 'firebase-admin';
import { updateNotionLeadStatus } from '../services/notionCRM';
import { calculateRouteDistance } from '../services/routeService';
import { calcularCotizacion, determinarConfiguracion, type ConfiguracionSCT } from '../services/pricingEngine';
import { TRIP_STATUSES } from '../tripConstants';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

// ─── FIREBASE ─────────────────────────────────────────────────────────────────
if (!admin.apps.length) {
  // Strip UTF-8 BOM (﻿) que PowerShell inyecta al escribir .env.local
  const raw = process.env.FIREBASE_ADMIN_KEY ?? '';
  const keyStr = raw.replace(/^﻿/, '').trim();

  console.log(`[Firebase] key presente: ${!!keyStr} | longitud: ${keyStr.length}`);

  let credential: admin.credential.Credential;
  try {
    const parsed = JSON.parse(keyStr);
    console.log(`[Firebase] JSON OK | project_id: ${parsed.project_id}`);
    credential = admin.credential.cert(parsed);
  } catch (e: any) {
    console.error(`[Firebase] Error parseando FIREBASE_ADMIN_KEY: ${e.message}`);
    console.error('[Firebase] Fallback a ADC — Firestore fallará si no hay cuenta de servicio local.');
    credential = admin.credential.applicationDefault();
  }

  admin.initializeApp({
    credential,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  });
  console.log('🔥 Firebase Admin inicializado.');
}
const db = admin.firestore();

// ─── GEMINI ───────────────────────────────────────────────────────────────────
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

const classifier = genAI.getGenerativeModel({
  model: 'gemini-2.0-flash-lite',
  generationConfig: { responseMimeType: 'application/json' },
});

const responder = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

// ═══════════════════════════════════════════════════════════════════════════════
// PARÁMETROS DE NEGOCIO
// ═══════════════════════════════════════════════════════════════════════════════

const DESCUENTO_MAX_AUTONOMO = 0.05;

// Subset of TRIP_STATUSES that triggers proactive WhatsApp push notifications
const NOTIFY_STATUSES = ['Cargando en Terminal', 'En Tránsito', 'Entregado'] as const;
type NotifyStatus = typeof NOTIFY_STATUSES[number];

// In-memory guard against rapid duplicate notifications within the same process run
const pendingNotifications = new Set<string>();

// ═══════════════════════════════════════════════════════════════════════════════
// TIPOS
// ═══════════════════════════════════════════════════════════════════════════════

interface IntentResult {
  intent: 'cotizacion' | 'negociacion' | 'seguimiento' | 'consulta' | 'actualizacion' | 'soporte' | 'saludo' | 'otro';
  entities: {
    origen?: string;
    destino?: string;
    config?: 'Full' | 'Sencillo';
    pesoTon?: number;
    precioSolicitado?: number;
    viajeId?: string;
    nuevoEstatus?: string;
    eta?: string;
    alerta?: string;
    progreso?: number;
  };
  sentiment: 'neutral' | 'urgente' | 'molesto' | 'satisfecho';
  needsHandoff: boolean;
}

interface PricingDecision {
  enTabla: boolean;
  precioAprobado: number | null;
  tarifaMaxima: number;
  tarifaMinima: number;
  pisoAutonomo: number;
  decision: 'cotizar' | 'negociar_aprobado' | 'escalar' | 'ruta_no_disponible';
  resumen: string;
}

interface BusinessContext {
  pricing?: PricingDecision;
  trips?: any[];
  updateResult?: boolean;
  leadUpserted?: boolean;
  shouldHandoff: boolean;
  handoffReason?: string;
  contextBlocks: string[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE 1 — CLASIFICADOR DE INTENTO (JSON, TypeScript decide)
// ═══════════════════════════════════════════════════════════════════════════════

const VALID_STATUSES = TRIP_STATUSES.join(', ');

const CLASSIFIER_PROMPT = `Eres un clasificador JSON para una empresa de logística de carga terrestre.
Analiza el mensaje y responde SOLO con JSON válido con esta estructura exacta:

{
  "intent": "cotizacion" | "negociacion" | "seguimiento" | "consulta" | "actualizacion" | "soporte" | "saludo" | "otro",
  "entities": {
    "origen": string | null,
    "destino": string | null,
    "config": "Full" | "Sencillo" | null,
    "pesoTon": number | null,
    "precioSolicitado": number | null,
    "viajeId": string | null,
    "nuevoEstatus": string | null,
    "eta": string | null,
    "alerta": string | null,
    "progreso": number | null
  },
  "sentiment": "neutral" | "urgente" | "molesto" | "satisfecho",
  "needsHandoff": boolean
}

Reglas:
- cotizacion: pide precio o tarifa
- negociacion: propone un precio o pide descuento
- seguimiento: pregunta por estatus, ubicación, ETA o GPS de una carga en tránsito
- consulta: escribe "estatus", "dónde está mi carga", "mi viaje", o proporciona un ID de viaje para consultar su estado
- actualizacion: quiere modificar datos de un viaje (estatus, eta, alerta). Estatus válidos: ${VALID_STATUSES}
- soporte: tiene problema o queja
- saludo: saludo inicial o presentación
- needsHandoff: true si pide crédito a plazo, condiciones especiales, o hablar con persona humana`;

async function classifyIntent(message: string, recentHistory: string): Promise<IntentResult> {
  const prompt = `${CLASSIFIER_PROMPT}\n\nHistorial reciente:\n${recentHistory}\n\nMensaje: "${message}"`;
  try {
    const result = await classifier.generateContent(prompt);
    return JSON.parse(result.response.text()) as IntentResult;
  } catch {
    return { intent: 'otro', entities: {}, sentiment: 'neutral', needsHandoff: false };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MOTOR DE PRECIOS — TypeScript decide, LLM solo informa
// ═══════════════════════════════════════════════════════════════════════════════

async function evaluarPrecio(
  origen: string | undefined,
  destino: string | undefined,
  config: 'Full' | 'Sencillo' | undefined,
  pesoTon: number | undefined,
  precioSolicitado: number | undefined
): Promise<PricingDecision> {
  if (!origen || !destino) {
    return { enTabla: false, precioAprobado: null, tarifaMaxima: 0, tarifaMinima: 0, pisoAutonomo: 0, decision: 'ruta_no_disponible', resumen: 'No se proporcionó origen o destino.' };
  }

  try {
    const route = await calculateRouteDistance(origen, destino);

    const cfg: ConfiguracionSCT =
      config === 'Full' ? 'full'
      : config === 'Sencillo' ? 'sencillo'
      : pesoTon ? determinarConfiguracion(pesoTon)
      : 'sencillo';

    const cot = calcularCotizacion(route.distancia_km, cfg);

    const tarifaMaxima = cot.total_max;
    const tarifaMinima = cot.total_min;
    const pisoAutonomo = Math.max(tarifaMinima, tarifaMaxima * (1 - DESCUENTO_MAX_AUTONOMO));

    if (!precioSolicitado) {
      return {
        enTabla: true,
        precioAprobado: cot.precio_promedio,
        tarifaMaxima,
        tarifaMinima,
        pisoAutonomo,
        decision: 'cotizar',
        resumen:
          `Ruta: ${origen} → ${destino} | ${route.distancia_km} km | Config: ${cfg.toUpperCase()}\n` +
          `Precio aprobado: $${cot.precio_promedio.toLocaleString('es-MX')} MXN\n` +
          `Rango: $${tarifaMinima.toLocaleString('es-MX')} – $${tarifaMaxima.toLocaleString('es-MX')} MXN\n` +
          `Casetas estimadas: $${cot.casetas_estimado.toLocaleString('es-MX')} | Maniobra: $${cot.maniobra_aduana.toLocaleString('es-MX')}\n` +
          `Fuente distancia: ${route.source}`,
      };
    }

    if (precioSolicitado >= pisoAutonomo) {
      return {
        enTabla: true,
        precioAprobado: precioSolicitado,
        tarifaMaxima,
        tarifaMinima,
        pisoAutonomo,
        decision: 'negociar_aprobado',
        resumen:
          `Precio solicitado: $${precioSolicitado.toLocaleString('es-MX')} MXN — APROBADO (dentro del rango autónomo)\n` +
          `Descuento concedido: $${(tarifaMaxima - precioSolicitado).toLocaleString('es-MX')} MXN`,
      };
    }

    return {
      enTabla: true,
      precioAprobado: null,
      tarifaMaxima,
      tarifaMinima,
      pisoAutonomo,
      decision: 'escalar',
      resumen:
        `Precio solicitado: $${precioSolicitado.toLocaleString('es-MX')} MXN — POR DEBAJO DEL PISO AUTÓNOMO ($${pisoAutonomo.toLocaleString('es-MX')} MXN)\n` +
        `ACCIÓN: Escalar a humano. NO aprobar este precio.`,
    };
  } catch (err) {
    console.error('❌ Error motor de precios:', err);
    return { enTabla: false, precioAprobado: null, tarifaMaxima: 0, tarifaMinima: 0, pisoAutonomo: 0, decision: 'ruta_no_disponible', resumen: 'Error calculando ruta.' };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// FIRESTORE TOOLS
// ═══════════════════════════════════════════════════════════════════════════════

async function findClientTrips(phoneNumber: string): Promise<any[]> {
  const leadsSnap = await db.collection('leads_transporte')
    .where('telefono', '==', phoneNumber).limit(1).get();

  if (leadsSnap.empty) return [];

  const clienteId = leadsSnap.docs[0].data().clienteId as string | undefined;
  if (!clienteId) return [];

  const snap = await db.collection('viajes')
    .where('clienteId', '==', clienteId).get();

  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function findTripById(viajeId: string, phoneNumber: string): Promise<any | null> {
  try {
    const doc = await db.collection('viajes').doc(viajeId).get();
    if (!doc.exists) return null;

    // Verify the querying phone belongs to this trip's client
    const data = doc.data()!;
    const leadsSnap = await db.collection('leads_transporte')
      .where('telefono', '==', phoneNumber).limit(1).get();

    if (!leadsSnap.empty) {
      const leadClienteId = leadsSnap.docs[0].data().clienteId;
      if (leadClienteId && leadClienteId !== data.clienteId) return null;
    }

    return { id: doc.id, ...data };
  } catch {
    return null;
  }
}

async function updateTripFromBot(
  viajeId: string,
  updates: { estatus?: string; eta?: string; alerta?: string | null; progreso?: number }
): Promise<boolean> {
  try {
    await db.collection('viajes').doc(viajeId).update({
      ...updates,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedByBot: true,
    });
    return true;
  } catch {
    return false;
  }
}

async function upsertLead(
  phoneNumber: string,
  data: { origen?: string; destino?: string; config?: string; tarifaCotizada?: number }
): Promise<void> {
  try {
    const ref = db.collection('leads_transporte');
    const snap = await ref.where('telefono', '==', phoneNumber).limit(1).get();
    const payload = {
      telefono: phoneNumber,
      ...data,
      botActive: true,
      estatus: 'Prospecto Calificado',
      ultimaInteraccion: admin.firestore.FieldValue.serverTimestamp(),
    };
    if (snap.empty) {
      await ref.add({ ...payload, creadoAt: admin.firestore.FieldValue.serverTimestamp() });
    } else {
      await snap.docs[0].ref.update(payload);
    }
  } catch (err) {
    console.error('❌ Error upsertLead:', err);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROACTIVE NOTIFICATIONS — Firestore listener for push alerts
// ═══════════════════════════════════════════════════════════════════════════════

function normalizePhoneToWA(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const withCountry = digits.startsWith('52') ? digits : `52${digits}`;
  return `${withCountry}@c.us`;
}

async function getClientPhoneForTrip(clienteId: string): Promise<string | null> {
  try {
    const userDoc = await db.collection('usuarios').doc(clienteId).get();
    if (userDoc.exists && userDoc.data()?.telefono) {
      return userDoc.data()!.telefono as string;
    }
  } catch { /* fall through */ }

  try {
    const snap = await db.collection('leads_transporte')
      .where('clienteId', '==', clienteId).limit(1).get();
    if (!snap.empty && snap.docs[0].data().telefono) {
      return snap.docs[0].data().telefono as string;
    }
  } catch { /* fall through */ }

  return null;
}

function buildStatusMessage(status: NotifyStatus, gpsUrl?: string | null): string {
  switch (status) {
    case 'Cargando en Terminal':
      return '📦 Tu unidad ha ingresado a la terminal y está iniciando proceso de carga.';
    case 'En Tránsito':
      return `🚛 ¡Ruta iniciada! Tu carga ya está en movimiento.${gpsUrl ? ` Puedes rastrearla aquí: ${gpsUrl}` : ''}`;
    case 'Entregado':
      return '✅ Entrega exitosa. Tu contenedor ha sido liberado en destino.';
  }
}

async function sendProactiveMessage(chatId: string, text: string, waClient: Client): Promise<void> {
  try {
    await waClient.sendMessage(chatId, text);
    console.log(`📤 Push → ${chatId.replace('@c.us', '')}: "${text.substring(0, 70)}..."`);
  } catch (err) {
    console.error(`❌ Error enviando push a ${chatId}:`, err);
  }
}

function startFirestoreListener(waClient: Client): void {
  type CachedState = { estatus: string; alerta: string | null };
  const stateCache = new Map<string, CachedState>();
  let initialized = false;

  db.collection('viajes').onSnapshot(async (snapshot) => {
    if (!initialized) {
      snapshot.docs.forEach(doc => {
        const d = doc.data();
        stateCache.set(doc.id, { estatus: d.estatus ?? '', alerta: d.alerta ?? null });
      });
      initialized = true;
      console.log(`👂 Listener activo — ${snapshot.docs.length} viajes en monitoreo.`);
      return;
    }

    for (const change of snapshot.docChanges()) {
      const doc = change.doc;
      const newData = doc.data();

      if (change.type === 'added') {
        stateCache.set(doc.id, { estatus: newData.estatus ?? '', alerta: newData.alerta ?? null });
        continue;
      }

      if (change.type !== 'modified') continue;

      const prev = stateCache.get(doc.id) ?? { estatus: '', alerta: null };
      // Update cache before any awaits to prevent duplicate processing on re-trigger
      stateCache.set(doc.id, { estatus: newData.estatus ?? '', alerta: newData.alerta ?? null });

      // Changes written by the bot itself must not loop back as notifications
      if (newData.updatedByBot === true) continue;

      const clienteId = newData.clienteId as string | undefined;
      if (!clienteId) continue;

      // ── ALERTA push ──────────────────────────────────────────────────────────
      const newAlerta = newData.alerta ?? null;
      if (newAlerta && newAlerta !== prev.alerta) {
        const phone = await getClientPhoneForTrip(clienteId);
        if (phone) {
          const msg = `🚨 MORF Alert: Se ha reportado una novedad en tu viaje ${doc.id}. Detalle: ${newAlerta}. Tu equipo operativo ya está atendiendo la situación.`;
          await sendProactiveMessage(normalizePhoneToWA(phone), msg, waClient);
        }
      }

      // ── ESTATUS push ─────────────────────────────────────────────────────────
      const newEstatus = newData.estatus ?? '';
      if (newEstatus !== prev.estatus && (NOTIFY_STATUSES as ReadonlyArray<string>).includes(newEstatus)) {
        const dedupKey = `${doc.id}::${newEstatus}`;
        if (pendingNotifications.has(dedupKey)) continue;

        // Cross-session dedup: check Firestore log
        const notifLog: Record<string, string> = newData.notificaciones ?? {};
        if (notifLog[newEstatus]) {
          console.log(`⏭️  Push '${newEstatus}' para ${doc.id} ya registrado — skip.`);
          continue;
        }

        pendingNotifications.add(dedupKey);
        try {
          const phone = await getClientPhoneForTrip(clienteId);
          if (phone) {
            const msg = buildStatusMessage(newEstatus as NotifyStatus, newData.cuentaEspejoUrl ?? null);
            await sendProactiveMessage(normalizePhoneToWA(phone), msg, waClient);

            // Persist notification log so restarts don't re-send
            await db.collection('viajes').doc(doc.id).update({
              [`notificaciones.${newEstatus}`]: new Date().toISOString(),
            }).catch(() => {});
          }
        } finally {
          pendingNotifications.delete(dedupKey);
        }
      }
    }
  }, (err) => {
    console.error('❌ Firestore listener error:', err);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE 2 — MOTOR DE NEGOCIO (TypeScript, decisiones deterministas)
// ═══════════════════════════════════════════════════════════════════════════════

async function runBusinessEngine(intent: IntentResult, phoneNumber: string): Promise<BusinessContext> {
  const ctx: BusinessContext = {
    shouldHandoff: intent.needsHandoff,
    handoffReason: intent.needsHandoff ? 'Cliente solicitó condiciones especiales o atención humana' : undefined,
    contextBlocks: [],
  };

  if (ctx.shouldHandoff) return ctx;

  const { entities } = intent;

  // ── COTIZACIÓN / NEGOCIACIÓN ──────────────────────────────────────────────
  if (intent.intent === 'cotizacion' || intent.intent === 'negociacion') {
    const pricing = await evaluarPrecio(
      entities.origen, entities.destino, entities.config, entities.pesoTon, entities.precioSolicitado
    );
    ctx.pricing = pricing;

    if (pricing.decision === 'ruta_no_disponible') {
      ctx.contextBlocks.push(
        `[MOTOR DE PRECIOS] Ruta no disponible o datos insuficientes.\n` +
        `INSTRUCCIÓN: Solicita al cliente origen, destino y configuración (Full/Sencillo). No inventes precios.`
      );
    } else if (pricing.decision === 'escalar') {
      ctx.contextBlocks.push(
        `[MOTOR DE PRECIOS — ESCALAR]\n${pricing.resumen}\n` +
        `INSTRUCCIÓN: El precio solicitado está fuera del rango autónomo. Indica que un estratega revisará el caso.`
      );
      ctx.shouldHandoff = true;
      ctx.handoffReason = 'Precio solicitado por debajo del piso autónomo';
    } else {
      ctx.contextBlocks.push(
        `[MOTOR DE PRECIOS — APROBADO]\n${pricing.resumen}\n` +
        `INSTRUCCIÓN: Presenta este precio al cliente de forma natural. No menciones rangos internos ni costos.` +
        (pricing.decision === 'negociar_aprobado' ? `\nEl descuento está aprobado. Confirma el precio solicitado por el cliente.` : '')
      );

      if (entities.origen && entities.destino) {
        await upsertLead(phoneNumber, {
          origen: entities.origen,
          destino: entities.destino,
          config: entities.config ?? 'Sencillo',
          tarifaCotizada: pricing.precioAprobado ?? undefined,
        });
        ctx.leadUpserted = true;
      }
    }
  }

  // ── SEGUIMIENTO / CONSULTA ────────────────────────────────────────────────
  if (intent.intent === 'seguimiento' || intent.intent === 'consulta' || intent.intent === 'actualizacion') {
    // T3: If a specific trip ID is provided, fetch it directly
    let trips: any[];
    if (entities.viajeId && (intent.intent === 'consulta' || intent.intent === 'seguimiento')) {
      const trip = await findTripById(entities.viajeId, phoneNumber);
      trips = trip ? [trip] : [];
    } else {
      trips = await findClientTrips(phoneNumber);
    }
    ctx.trips = trips;

    if (trips.length === 0) {
      ctx.contextBlocks.push(
        `[FIRESTORE] No se encontraron viajes para este número${entities.viajeId ? ` con ID ${entities.viajeId}` : ''}.\n` +
        `INSTRUCCIÓN: Pide el ID del viaje (ej. ABC123) o confirma que el número esté registrado en la plataforma.`
      );
    } else {
      const summaries = trips.map(t => {
        const diasLibres = t.datosCartaPorte?.fechaVencimientoDiasLibres
          ? ` | Días libres vencen: ${t.datosCartaPorte.fechaVencimientoDiasLibres}`
          : '';
        const gps = t.cuentaEspejoUrl ? ` | GPS: ${t.cuentaEspejoUrl}` : '';
        const alerta = t.alerta ? ` | ⚠️ ${t.alerta}` : '';
        return `• ${t.id} | ${t.origen} → ${t.destino} | Estatus: ${t.estatus} | Progreso: ${t.progreso ?? 0}% | ETA: ${t.eta ?? 'Por confirmar'}${gps}${diasLibres}${alerta}`;
      }).join('\n');
      ctx.contextBlocks.push(
        `[FIRESTORE — VIAJES]\n${summaries}\n` +
        `INSTRUCCIÓN: Informa el estatus de forma clara y directa. Si hay GPS, compártelo. Si hay días libres próximos a vencer, menciónalo.`
      );
    }

    if (intent.intent === 'actualizacion' && entities.viajeId) {
      const updates: Record<string, any> = {};
      if (entities.nuevoEstatus) updates.estatus = entities.nuevoEstatus;
      if (entities.eta) updates.eta = entities.eta;
      if (entities.alerta !== undefined) updates.alerta = entities.alerta ?? null;
      if (entities.progreso !== undefined) updates.progreso = entities.progreso;

      if (Object.keys(updates).length > 0) {
        const ok = await updateTripFromBot(entities.viajeId, updates);
        ctx.updateResult = ok;
        ctx.contextBlocks.push(
          ok
            ? `[FIRESTORE — ACTUALIZACIÓN OK] Viaje ${entities.viajeId} actualizado: ${JSON.stringify(updates)}.\nINSTRUCCIÓN: Confirma al cliente que el viaje fue actualizado.`
            : `[FIRESTORE — ERROR] No se pudo actualizar el viaje ${entities.viajeId}.\nINSTRUCCIÓN: Indica que habrá un estratega en contacto.`
        );
        if (!ok) {
          ctx.shouldHandoff = true;
          ctx.handoffReason = 'Error actualizando viaje desde WhatsApp';
        }
      }
    }
  }

  // ── SOPORTE CON QUEJA GRAVE ───────────────────────────────────────────────
  if (intent.intent === 'soporte' && intent.sentiment === 'molesto') {
    ctx.shouldHandoff = true;
    ctx.handoffReason = 'Cliente molesto — requiere atención humana inmediata';
  }

  return ctx;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE 3 — GENERADOR DE RESPUESTA (LLM con contexto de negocio inyectado)
// ═══════════════════════════════════════════════════════════════════════════════

const BASE_SYSTEM = `Eres el Agente Comercial Digital de MORF Logistics. Especialista en fletes terrestres desde puertos mexicanos (Manzanillo, Lázaro Cárdenas).

Personalidad: Profesional, directo, con dominio técnico B2B. Sin rodeos. Sin tecnicismos innecesarios.

Reglas inamovibles:
1. Respuestas de máximo 3 párrafos cortos. Ideal: 1-2.
2. Siempre en español.
3. Nunca inventes precios, márgenes ni datos internos.
4. Solo usa los precios que el MOTOR DE PRECIOS te proporciona en el contexto.
5. Nunca cites el contexto técnico textualmente — úsalo como base, exprésalo naturalmente.
6. Si el motor indica escalar: "Para esta condición, un estratega de MORF te contactará de inmediato."`;

async function generateResponse(
  message: string,
  biz: BusinessContext,
  history: { role: string; parts: { text: string }[] }[]
): Promise<string> {
  const contextSection = biz.contextBlocks.length > 0
    ? `\n\n--- CONTEXTO OPERATIVO (confidencial, no citar textualmente) ---\n${biz.contextBlocks.join('\n\n')}\n---`
    : '';

  const chat = responder.startChat({
    history: [
      { role: 'user', parts: [{ text: BASE_SYSTEM + contextSection }] },
      { role: 'model', parts: [{ text: 'Listo. Opero con el contexto recibido.' }] },
      ...history,
    ],
  });

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const result = await chat.sendMessage(message);
      return result.response.text();
    } catch (err: any) {
      const is429 = err?.status === 429;
      if (is429 && attempt < 3) {
        const delay = attempt * 12_000; // 12s, 24s
        console.warn(`⏳ Gemini 429 — reintento ${attempt}/3 en ${delay / 1000}s`);
        await new Promise(r => setTimeout(r, delay));
      } else {
        throw err;
      }
    }
  }
  throw new Error('Gemini no respondió tras 3 intentos');
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDOFF
// ═══════════════════════════════════════════════════════════════════════════════

async function triggerHandoff(
  phoneNumber: string,
  reason: string,
  leadId: string | null,
  leadData: any
): Promise<void> {
  console.log(`🚨 Handoff [${phoneNumber}]: ${reason}`);

  await db.collection('whatsapp_chats').doc(phoneNumber).set(
    { botActive: false, handoffReason: reason, updatedAt: admin.firestore.FieldValue.serverTimestamp() },
    { merge: true }
  );

  if (leadId) {
    await db.collection('leads_transporte').doc(leadId).update({ botActive: false });
    const notionPageId = leadData?.notionPageId;
    if (notionPageId) {
      await updateNotionLeadStatus(notionPageId, 'Atención Humana Requerida').catch(() => {});
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// WHATSAPP CLIENT
// ═══════════════════════════════════════════════════════════════════════════════

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: '.wwebjs_auth' }),
  puppeteer: { args: ['--no-sandbox', '--disable-setuid-sandbox'] },
});

client.on('qr', (qr) => {
  console.log('📲 Escanea el QR con tu WhatsApp:');
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  console.log('✅ Agente MORF conectado.');
  startFirestoreListener(client);
});

client.on('message', async (msg) => {
  const senderId = msg.from;
  if (senderId.includes('@g.us') || senderId === 'status@broadcast') return;

  const phoneNumber = senderId.replace('@c.us', '');
  const incomingText = msg.body;

  try {
    // 1. Verificar si el bot está silenciado (handoff activo)
    const leadsSnap = await db.collection('leads_transporte')
      .where('telefono', '==', phoneNumber).limit(1).get();

    const leadDoc = leadsSnap.empty ? null : leadsSnap.docs[0];
    const leadId = leadDoc?.id ?? null;
    const leadData = leadDoc?.data();

    if (leadData?.botActive === false) {
      console.log(`🔇 Bot silenciado (lead) para ${phoneNumber}.`);
      return;
    }

    const chatRef = db.collection('whatsapp_chats').doc(phoneNumber);
    const chatDoc = await chatRef.get();

    if (chatDoc.exists && chatDoc.data()?.botActive === false) {
      console.log(`🔇 Bot silenciado (chat) para ${phoneNumber}.`);
      return;
    }

    // 2. Recuperar historial — últimos 10 turnos
    const rawMessages: any[] = chatDoc.exists ? (chatDoc.data()?.messages ?? []) : [];
    const last10 = rawMessages.slice(-10);

    const validMessages = last10.filter(
      (m: any) => typeof m.content === 'string' && m.content.trim().length > 0
    );
    const history: { role: string; parts: { text: string }[] }[] = [];
    for (const m of validMessages) {
      const role = m.role === 'bot' ? 'model' : 'user';
      if (history.length > 0 && history[history.length - 1].role === role) continue;
      history.push({ role, parts: [{ text: m.content.trim() }] });
    }
    if (history.length > 0 && history[0].role !== 'user') history.shift();

    const recentText = last10
      .map((m: any) => `${m.role === 'bot' ? 'Agente' : 'Cliente'}: ${m.content}`)
      .join('\n');

    console.log(`📩 ${phoneNumber}: ${incomingText}`);

    // 3. Stage 1 — Clasificar intento
    const intent = await classifyIntent(incomingText, recentText);
    console.log(`🧠 Intent: ${intent.intent} | Sentiment: ${intent.sentiment} | Handoff: ${intent.needsHandoff}`);

    // 4. Stage 2 — Motor de negocio
    const biz = await runBusinessEngine(intent, phoneNumber);

    // 5. Handoff determinista
    if (biz.shouldHandoff) {
      const handoffMsg = 'Entendido. Para esta situación un estratega operativo de MORF revisará tu caso y se pondrá en contacto a la brevedad.';
      await msg.reply(handoffMsg);
      await triggerHandoff(phoneNumber, biz.handoffReason ?? '', leadId, leadData);
      return;
    }

    // 6. Stage 3 — Generar respuesta
    const botResponse = await generateResponse(incomingText, biz, history);
    await msg.reply(botResponse);

    // 7. Persistir historial
    await chatRef.set({
      phoneNumber,
      botActive: true,
      messages: admin.firestore.FieldValue.arrayUnion(
        { role: 'user', content: incomingText, timestamp: new Date() },
        { role: 'bot', content: botResponse, timestamp: new Date() }
      ),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

  } catch (error) {
    console.error('❌ Error procesando mensaje:', error);
    await msg.reply('Experimento una intermitencia técnica. Un estratega de MORF te contactará a la brevedad.');
  }
});

client.initialize();
