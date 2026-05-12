import { Client, LocalAuth } from 'whatsapp-web.js';
import qrcode from 'qrcode-terminal';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as admin from 'firebase-admin';
import { updateNotionLeadStatus } from '../services/notionCRM';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

// ═══════════════════════════════════════════
// INICIALIZACIÓN DE FIREBASE ADMIN
// ═══════════════════════════════════════════
if (!admin.apps.length) {
  try {
    // Si tienes un service_account.json, puedes usar:
    // const serviceAccount = require('../../../service_account.json');
    // admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
    
    // Si estás en un entorno con Application Default Credentials (ej. Vercel, GCP, o local con gcloud auth):
    admin.initializeApp({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    });
    console.log('🔥 Firebase Admin inicializado.');
  } catch (error) {
    console.error('❌ Error al inicializar Firebase Admin:', error);
  }
}

const db = admin.firestore();

// ═══════════════════════════════════════════
// INICIALIZACIÓN DE GEMINI
// ═══════════════════════════════════════════
const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const genAI = new GoogleGenerativeAI(GEMINI_KEY);
const geminiModel = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

// ═══════════════════════════════════════════
// SYSTEM PROMPT
// ═══════════════════════════════════════════
const SYSTEM_PROMPT = `Eres el Estratega Digital de MORF Logistics. Eres experto en fletes terrestres, cajas secas, fulles y puertos mexicanos (Manzanillo/Lázaro Cárdenas).

Tu personalidad: Profesional, directo y con alto conocimiento técnico del sector logístico B2B.

Instrucción de Handoff: Si el cliente pide negociar fuertemente la tarifa, solicita crédito, o pide explícitamente hablar con un humano, responde: 'Entiendo. Un estratega operativo revisará tu caso de inmediato' e INCLUYE exactamente al final de tu respuesta la palabra clave secreta: [TRIGGER_HANDOFF].

Reglas adicionales:
- Mantén tus respuestas concisas (máximo 2-3 párrafos cortos).
- Nunca ofrezcas precios menores a nuestro costo operativo.
- Responde siempre en español.`;

// ═══════════════════════════════════════════
// INICIALIZACIÓN DE WHATSAPP
// ═══════════════════════════════════════════
const client = new Client({
  authStrategy: new LocalAuth({ dataPath: '.wwebjs_auth' }),
  puppeteer: {
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

client.on('qr', (qr) => {
  console.log('📲 Escanea este QR con tu WhatsApp para vincular el bot:');
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  console.log('✅ Agente de WhatsApp conectado y listo para operar.');
});

// ═══════════════════════════════════════════
// LISTENER PRINCIPAL DE MENSAJES
// ═══════════════════════════════════════════
client.on('message', async (msg) => {
  const senderId = msg.from;
  const phoneNumber = senderId.replace('@c.us', '');
  const incomingText = msg.body;

  // 1. Filtro Inicial: Ignorar grupos y estados
  if (senderId.includes('@g.us') || senderId === 'status@broadcast') {
    return;
  }

  try {
    // 2. Verificación de Handoff (Buscar lead en leads_transporte)
    const leadsRef = db.collection('leads_transporte');
    const q = leadsRef.where('telefono', '==', phoneNumber).limit(1);
    const leadsSnapshot = await q.get();

    let leadDoc = null;
    let leadId = null;
    let botActive = true;

    if (!leadsSnapshot.empty) {
      leadDoc = leadsSnapshot.docs[0];
      leadId = leadDoc.id;
      const leadData = leadDoc.data();
      
      // Si botActive explícitamente es false, ignoramos el mensaje
      if (leadData.botActive === false) {
        console.log(`🔇 Mensaje ignorado para ${phoneNumber}. El bot está silenciado (Handoff activo).`);
        return;
      }
    }

    // 3. Recuperación de Memoria
    const chatRef = db.collection('whatsapp_chats').doc(phoneNumber);
    const chatDoc = await chatRef.get();
    let history: { role: string; parts: { text: string }[] }[] = [];

    if (chatDoc.exists) {
      const chatData = chatDoc.data();
      if (chatData?.botActive === false) {
        console.log(`🔇 Mensaje ignorado para ${phoneNumber}. El bot está silenciado en historial.`);
        return;
      }
      
      const rawMessages = chatData?.messages || [];
      // Tomar últimos 4 mensajes para contexto
      const lastMessages = rawMessages.slice(-4);
      
      history = lastMessages.map((m: any) => ({
        role: m.role === 'bot' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));
    }

    console.log(`📩 Recibido de ${phoneNumber}: ${incomingText}`);

    // Iniciar chat con Gemini
    const chat = geminiModel.startChat({
      history: [
        { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
        { role: 'model', parts: [{ text: 'Entendido. Estoy listo para operar como Estratega Digital de MORF Logistics.' }] },
        ...history
      ]
    });

    // 4. Procesamiento de la Respuesta
    const result = await chat.sendMessage(incomingText);
    let botResponse = result.response.text();

    // Evaluar si contiene la palabra clave de Handoff
    if (botResponse.includes('[TRIGGER_HANDOFF]')) {
      console.log(`🚨 Handoff detectado para ${phoneNumber}. Silenciando bot...`);
      
      // Limpiar la palabra clave antes de enviar
      botResponse = botResponse.replace(/\[TRIGGER_HANDOFF\]/g, '').trim();

      // Enviar el mensaje final al cliente
      if (botResponse) {
        await msg.reply(botResponse);
      }

      // Actualizar Firestore para apagar el bot
      if (leadId) {
        await leadsRef.doc(leadId).update({ botActive: false });
        
        // Buscar el Notion Page ID si existe para actualizar el status
        const leadData = leadDoc?.data();
        if (leadData?.notionPageId) {
          await updateNotionLeadStatus(leadData.notionPageId, 'Atención Humana Requerida');
        } else {
          console.warn('⚠️ No se encontró notionPageId en el lead. Se debe actualizar el Notion Page ID al crear el lead.');
        }
      }

      // Apagar bot en la colección de chats también por seguridad
      await chatRef.set({
        botActive: false,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

    } else {
      // Flujo normal: enviar respuesta y guardar historial
      await msg.reply(botResponse);
      
      // Actualizar historial
      const newMessages = [
        { role: 'user', content: incomingText, timestamp: new Date() },
        { role: 'bot', content: botResponse, timestamp: new Date() }
      ];

      await chatRef.set({
        phoneNumber,
        messages: admin.firestore.FieldValue.arrayUnion(...newMessages),
        botActive: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }

  } catch (error) {
    console.error('❌ Error procesando el mensaje:', error);
    await msg.reply('Lo lamento, en este momento estoy experimentando intermitencias. Un estratega se comunicará contigo a la brevedad.');
  }
});

// Arrancar el cliente
client.initialize();
