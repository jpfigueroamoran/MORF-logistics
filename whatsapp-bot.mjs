/**
 * MORF Logistics - WhatsApp Agente IA Bidireccional
 * 
 * Ejecución: node whatsapp-bot.mjs
 * 
 * Features:
 * - Agente conversacional con Gemini + memoria Firebase
 * - Intent routing: Ventas / Tracking / Human Handoff
 * - Consulta viajes en Firestore para rastreo
 * - Protocolo de silencio estratégico (Human Handoff)
 */

import pkg from 'whatsapp-web.js';
const { Client, LocalAuth } = pkg;
import qrcode from 'qrcode-terminal';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, getDoc, setDoc, getDocs, query, where, orderBy, limit, addDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Client as NotionClient } from '@notionhq/client';
import dotenv from 'dotenv';
import { createInterface } from 'readline';

dotenv.config({ path: '.env.local' });

// ═══════════════════════════════════════════
// FIREBASE
// ═══════════════════════════════════════════
const firebaseApp = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
});
const db = getFirestore(firebaseApp);
console.log('🔥 Firebase conectado.');

// ═══════════════════════════════════════════
// GEMINI AI
// ═══════════════════════════════════════════
const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
let geminiModel = null;
if (GEMINI_KEY) {
  const genAI = new GoogleGenerativeAI(GEMINI_KEY);
  geminiModel = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
  console.log('🤖 Gemini IA activado.');
}

// ═══════════════════════════════════════════
// NOTION CRM
// ═══════════════════════════════════════════
const notion = process.env.NOTION_API_KEY ? new NotionClient({ auth: process.env.NOTION_API_KEY }) : null;
const NOTION_DB = process.env.NOTION_DATABASE_ID || '';

// ═══════════════════════════════════════════
// SYSTEM PROMPT - EL CEREBRO DEL AGENTE
// ═══════════════════════════════════════════
const SYSTEM_PROMPT = `
Eres el Agente Comercial IA de "MORF Logistics", operadora terrestre líder en retiro de contenedores desde Lázaro Cárdenas y Manzanillo.

PERSONALIDAD: Profesional, directo, cálido. Dominas el lenguaje del medio: fulles, sencillos, cajas secas, plataformas, carta porte, cuenta espejo, terminales portuarias, maniobras. Respuestas cortas (máx 3 párrafos). Sin asteriscos para negritas. Máximo 3 emojis por mensaje.

TABULADOR:
- Sencillo (hasta 22 Ton): $75-$85/km + casetas + $2,500 maniobra aduana
- Full/Doble Articulado (>22 Ton): $108-$120/km + casetas + $2,500 maniobra

DISTANCIAS (km): Lázaro→Qro:520, Lázaro→CDMX:650, Lázaro→GDL:550, Lázaro→MTY:1100, Lázaro→León:560, Lázaro→Morelia:380, Manzanillo→Qro:620, Manzanillo→CDMX:780, Manzanillo→GDL:310, Manzanillo→MTY:1050, Manzanillo→León:460

SERVICIOS: Rastreo satelital 24/7, Carta Porte CFDI 4.0, MORF Sentinel (alertas climáticas/bloqueos), Torre de Control web.
HORARIO: L-V 7am-7pm, Sáb 8am-2pm.
WEB: https://morf-logistics.vercel.app

CLASIFICACIÓN DE INTENCIÓN - Al final de CADA respuesta, agrega una línea oculta con el formato:
[INTENT:VENTAS] si el cliente pregunta por precios, cotizaciones, disponibilidad, rutas
[INTENT:TRACKING] si pregunta por estatus, ubicación, rastreo, su contenedor o carga
[INTENT:HANDOFF] si pide hablar con humano, negociar crédito, HAZMAT, o cargas especiales

MANEJO DE OBJECIONES:
- "Muy caro": Explica que incluyes seguro, rastreo 24/7, Carta Porte digital y maniobra. Compara con el costo de una demora o extravío.
- "Crédito a 30 días": Dile que manejan esquemas de crédito para clientes recurrentes, pero la primera operación es prepago. Si insiste, ofrece pasarlo con un ejecutivo.
- "HAZMAT / Carga peligrosa": No manejas HAZMAT directamente. Ofrece pasarlo con un especialista.
- "Ya tengo transportista": Pregunta si su transportista le ofrece Torre de Control con rastreo en tiempo real y alertas predictivas. Ese es tu diferenciador.
- "Necesito para hoy": Si hay disponibilidad inmediata, confírmala. Si no, ofrece la primera ventana disponible.

SI RECIBES DATOS DE TRACKING DEL SISTEMA, inclúyelos naturalmente en tu respuesta.
`;

// ═══════════════════════════════════════════
// FIREBASE: CHAT HISTORY
// ═══════════════════════════════════════════
async function getChatHistory(phone) {
  try {
    const chatRef = doc(db, 'whatsapp_chats', phone);
    const chatSnap = await getDoc(chatRef);
    if (chatSnap.exists()) return chatSnap.data();
    return { messages: [], botActive: true };
  } catch (e) {
    console.error('❌ Error leyendo historial:', e.message);
    return { messages: [], botActive: true };
  }
}

async function saveChatMessage(phone, role, text) {
  try {
    const chatRef = doc(db, 'whatsapp_chats', phone);
    const chatSnap = await getDoc(chatRef);
    const data = chatSnap.exists() ? chatSnap.data() : { messages: [], botActive: true };
    
    data.messages.push({ role, text, timestamp: new Date().toISOString() });
    // Mantener solo últimos 20 mensajes
    if (data.messages.length > 20) data.messages = data.messages.slice(-20);
    data.lastActivity = new Date().toISOString();
    
    await setDoc(chatRef, data, { merge: true });
  } catch (e) {
    console.error('❌ Error guardando mensaje:', e.message);
  }
}

async function setBotActive(phone, active) {
  try {
    const chatRef = doc(db, 'whatsapp_chats', phone);
    await setDoc(chatRef, { botActive: active, lastActivity: new Date().toISOString() }, { merge: true });
  } catch (e) {
    console.error('❌ Error actualizando botActive:', e.message);
  }
}

// ═══════════════════════════════════════════
// FIREBASE: TRACKING DE VIAJES
// ═══════════════════════════════════════════
async function buscarViajesCliente(phone) {
  try {
    // Buscar cliente por teléfono en la colección clientes
    const clientesSnap = await getDocs(collection(db, 'clientes'));
    let clienteId = null;
    clientesSnap.forEach(d => {
      const data = d.data();
      if (data.telefono && phone.includes(data.telefono.replace(/\D/g, '').slice(-10))) {
        clienteId = d.id;
      }
    });

    if (!clienteId) return null;

    // Buscar viajes activos de ese cliente
    const viajesQuery = query(
      collection(db, 'viajes'),
      where('clienteId', '==', clienteId),
      orderBy('createdAt', 'desc'),
      limit(3)
    );
    const viajesSnap = await getDocs(viajesQuery);
    const viajes = [];
    viajesSnap.forEach(d => viajes.push({ id: d.id, ...d.data() }));
    return viajes.length > 0 ? viajes : null;
  } catch (e) {
    console.error('❌ Error buscando viajes:', e.message);
    return null;
  }
}

// ═══════════════════════════════════════════
// NOTION: HUMAN HANDOFF UPDATE
// ═══════════════════════════════════════════
async function notifyHandoffNotion(phone) {
  if (!notion || !NOTION_DB) return;
  try {
    // Buscar si existe el lead en Notion por teléfono
    const search = await notion.databases.query({
      database_id: NOTION_DB,
      filter: { property: 'Teléfono', phone_number: { equals: phone.replace('@c.us', '').replace('52', '+52') } }
    });
    if (search.results.length > 0) {
      await notion.pages.update({
        page_id: search.results[0].id,
        properties: { 'Estatus': { select: { name: 'Atención Humana Requerida' } } }
      });
      console.log('📋 Notion actualizado: Atención Humana Requerida');
    }
  } catch (e) {
    console.error('⚠️ Error actualizando Notion:', e.message);
  }
}

// ═══════════════════════════════════════════
// GEMINI: RESPUESTA CON CONTEXTO
// ═══════════════════════════════════════════
async function getAIResponse(phone, userMessage, trackingData) {
  if (!geminiModel) return { text: getFallback(userMessage), intent: 'VENTAS' };

  try {
    const chatData = await getChatHistory(phone);
    
    // Construir historial para Gemini
    const history = chatData.messages.slice(-10).map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    }));

    // Inyectar datos de tracking si existen
    let enrichedMessage = userMessage;
    if (trackingData) {
      const trackingInfo = trackingData.map(v =>
        `[VIAJE ${v.contenedor || 'N/A'}]: ${v.origen}→${v.destino} | Estatus: ${v.estatus} | ETA: ${v.fechaEstimada || 'N/A'} | GPS: ${v.cuentaEspejoUrl || 'No disponible'}`
      ).join('\n');
      enrichedMessage = `${userMessage}\n\n[DATOS DEL SISTEMA - Viajes encontrados para este cliente]:\n${trackingInfo}`;
    }

    const chat = geminiModel.startChat({ history, systemInstruction: SYSTEM_PROMPT });
    const result = await chat.sendMessage(enrichedMessage);
    const fullResponse = result.response.text();

    // Extraer intent
    const intentMatch = fullResponse.match(/\[INTENT:(\w+)\]/);
    const intent = intentMatch ? intentMatch[1] : 'VENTAS';
    // Limpiar la etiqueta de intent del mensaje visible
    const cleanText = fullResponse.replace(/\[INTENT:\w+\]/g, '').trim();

    return { text: cleanText, intent };
  } catch (e) {
    console.error('❌ Gemini error:', e.message);
    return { text: getFallback(userMessage), intent: 'VENTAS' };
  }
}

function getFallback(msg) {
  const l = msg.toLowerCase();
  if (l.includes('cotizar') || l.includes('precio') || l.includes('flete'))
    return '🚛 Para cotización instantánea: https://morf-logistics.vercel.app/cotizador';
  if (l.includes('rastreo') || l.includes('contenedor') || l.includes('estatus'))
    return '📍 Consulta tu Torre de Control: https://morf-logistics.vercel.app/login';
  if (l.includes('hola') || l.includes('buenos') || l.includes('buenas'))
    return '👋 Soy el asistente de MORF Logistics. ¿Te ayudo con cotización o rastreo de carga?';
  return '🚛 Soy el asistente MORF. ¿Necesitas cotizar un flete o rastrear un contenedor?';
}

// ═══════════════════════════════════════════
// WHATSAPP CLIENT
// ═══════════════════════════════════════════
const client = new Client({
  authStrategy: new LocalAuth({ dataPath: './.wwebjs_auth' }),
  puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] }
});

client.on('qr', qr => {
  console.log('\n╔══════════════════════════════════════════╗');
  console.log('║  🚛 MORF Logistics - Agente IA v2.0      ║');
  console.log('╚══════════════════════════════════════════╝\n');
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  console.log('\n✅ Agente IA MORF operando.');
  console.log('📲 Escuchando mensajes entrantes...');
  console.log('⌨️  enviar <num> <msg> | ia <pregunta> | reactivar <num> | salir\n');
  rl.prompt();
});

client.on('disconnected', r => console.log('⚠️ Desconectado:', r));
client.on('auth_failure', m => console.error('❌ Auth:', m));

// ═══════════════════════════════════════════
// MENSAJE ENTRANTE → PIPELINE IA
// ═══════════════════════════════════════════
client.on('message', async (msg) => {
  if (msg.from.includes('@g.us') || msg.from === 'status@broadcast' || msg.fromMe) return;
  if (!msg.body || msg.body.trim().length === 0) return;

  const phone = msg.from;
  const userMessage = msg.body.trim();
  const ts = new Date().toLocaleTimeString();

  console.log(`\n📩 [${ts}] ${phone}: "${userMessage}"`);

  try {
    // Check Human Handoff flag
    const chatData = await getChatHistory(phone);
    if (!chatData.botActive) {
      console.log(`🔇 Bot silenciado para ${phone} (Human Handoff activo)`);
      return; // Silencio estratégico
    }

    // Guardar mensaje del usuario
    await saveChatMessage(phone, 'user', userMessage);

    // Buscar viajes si parece tracking
    const lowerMsg = userMessage.toLowerCase();
    const isTracking = ['rastreo', 'rastrear', 'ubicación', 'ubicacion', 'contenedor', 'estatus', 'dónde', 'donde', 'carga', 'viaje'].some(w => lowerMsg.includes(w));
    let trackingData = null;
    if (isTracking) {
      trackingData = await buscarViajesCliente(phone);
    }

    // Typing indicator
    const chat = await msg.getChat();
    await chat.sendStateTyping();

    // Obtener respuesta IA
    const { text: aiResponse, intent } = await getAIResponse(phone, userMessage, trackingData);

    console.log(`🧠 Intent: ${intent}`);

    // HUMAN HANDOFF
    if (intent === 'HANDOFF') {
      await msg.reply(aiResponse + '\n\n📞 Te estoy transfiriendo con un ejecutivo MORF. En breve te contactará directamente por este mismo chat.');
      await setBotActive(phone, false);
      await saveChatMessage(phone, 'model', aiResponse + ' [HANDOFF ACTIVADO]');
      await notifyHandoffNotion(phone);
      console.log(`🔴 HANDOFF activado para ${phone}. Bot silenciado.`);
      return;
    }

    // Respuesta normal
    await msg.reply(aiResponse);
    await saveChatMessage(phone, 'model', aiResponse);
    console.log(`🤖 Respuesta (${intent}): ${aiResponse.substring(0, 80)}...`);
  } catch (error) {
    console.error('❌ Pipeline error:', error.message);
    try { await msg.reply('Gracias por contactar MORF. Un ejecutivo te atenderá en breve. 🚛'); } catch (_) {}
  }
});

// ═══════════════════════════════════════════
// TERMINAL INTERACTIVA
// ═══════════════════════════════════════════
function formatDigits(p) {
  let d = p.replace(/\D/g, '');
  if (d.length === 10) d = '52' + d;
  if (d.length === 13 && d.startsWith('521')) d = '52' + d.substring(3);
  return d;
}

async function sendMsg(phone, message) {
  const digits = formatDigits(phone);
  const numberId = await client.getNumberId(digits);
  if (!numberId) { console.log(`❌ ${phone} no registrado en WhatsApp.`); return; }
  await client.sendMessage(numberId._serialized, message);
  console.log(`✅ Enviado a ${phone}`);
}

const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: 'MORF > ' });

rl.on('line', async (line) => {
  const input = line.trim();
  try {
    if (input.startsWith('enviar ')) {
      const parts = input.substring(7).split(' ');
      await sendMsg(parts[0], parts.slice(1).join(' '));
    } else if (input.startsWith('ia ')) {
      const resp = await getAIResponse('test', input.substring(3), null);
      console.log(`\n💬 [${resp.intent}]:\n${resp.text}\n`);
    } else if (input.startsWith('reactivar ')) {
      const num = formatDigits(input.substring(10)) + '@c.us';
      await setBotActive(num, true);
      console.log(`✅ Bot reactivado para ${num}`);
    } else if (input === 'salir' || input === 'exit') {
      await client.destroy();
      process.exit(0);
    } else if (input) {
      console.log('Comandos: enviar | ia | reactivar | salir');
    }
  } catch (e) { console.error('❌', e.message); }
  rl.prompt();
});

// ═══════════════════════════════════════════
// ERROR HANDLING GLOBAL
// ═══════════════════════════════════════════
process.on('unhandledRejection', (reason) => {
  console.error('⚠️ Unhandled Rejection:', reason);
});
process.on('uncaughtException', (error) => {
  console.error('🔴 Uncaught Exception:', error.message);
});

// ═══════════════════════════════════════════
// ARRANQUE
// ═══════════════════════════════════════════
console.log('🚀 MORF Agente IA v2.0 - Bidireccional + Human Handoff');
console.log('⏳ Conectando...\n');
client.initialize();
