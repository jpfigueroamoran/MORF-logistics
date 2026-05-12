/**
 * WhatsApp Bot Service - whatsapp-web.js
 * Envía mensajes automatizados de cotización vía WhatsApp Web.
 * 
 * ⚠️ IMPORTANTE: Este servicio requiere un proceso Node.js persistente.
 * NO funciona dentro de Vercel Serverless Functions.
 * Debe ejecutarse como un microservicio separado (ej. en tu PC, VPS o Render.com).
 * 
 * Para iniciar: npx ts-node src/lib/whatsapp/bot.ts
 * O bien: node -r ts-node/register src/lib/whatsapp/bot.ts
 * 
 * Costo: $0 (usa tu propia sesión de WhatsApp Web)
 */

import { Client, LocalAuth } from 'whatsapp-web.js';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const qrcode = require('qrcode-terminal');

let clientInstance: Client | null = null;
let isReady = false;

/**
 * Inicializa el cliente de WhatsApp Web.
 * La primera vez mostrará un QR en la terminal para escanear con tu celular.
 * Las sesiones posteriores se reconectan automáticamente (LocalAuth).
 */
export function initWhatsAppBot(): Client {
  if (clientInstance) return clientInstance;

  const client = new Client({
    authStrategy: new LocalAuth({
      dataPath: './.wwebjs_auth' // Persiste la sesión en disco
    }),
    puppeteer: {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--disable-gpu'
      ]
    }
  });

  client.on('qr', (qr) => {
    console.log('\n╔══════════════════════════════════════════╗');
    console.log('║  MORF Logistics - WhatsApp Bot           ║');
    console.log('║  Escanea este QR con tu celular:         ║');
    console.log('╚══════════════════════════════════════════╝\n');
    qrcode.generate(qr, { small: true });
  });

  client.on('ready', () => {
    isReady = true;
    console.log('\n✅ WhatsApp Bot MORF conectado y listo para enviar cotizaciones.\n');
  });

  client.on('disconnected', (reason) => {
    isReady = false;
    console.log('⚠️ WhatsApp Bot desconectado:', reason);
  });

  client.on('auth_failure', (msg) => {
    console.error('❌ Error de autenticación WhatsApp:', msg);
  });

  client.initialize();
  clientInstance = client;
  return client;
}

/**
 * Formatea un número de teléfono mexicano al formato requerido por WhatsApp.
 * Acepta: "+52 123 456 7890", "521234567890", "1234567890", etc.
 * Retorna: "521234567890@c.us"
 */
function formatPhoneNumber(phone: string): string {
  // Remover todo excepto dígitos
  let digits = phone.replace(/\D/g, '');

  // Si empieza con "52" y tiene 12 dígitos (código país + 10 dígitos), está bien
  // Si tiene 10 dígitos, agregar "52"
  if (digits.length === 10) {
    digits = '52' + digits;
  }
  // Si tiene 13 dígitos y empieza con "521", remover el "1" extra (formato antiguo)
  if (digits.length === 13 && digits.startsWith('521')) {
    digits = '52' + digits.substring(3);
  }

  return digits + '@c.us';
}

/**
 * Envía un mensaje de WhatsApp al número especificado.
 * Retorna true si el envío fue exitoso.
 */
export async function sendWhatsAppMessage(
  phone: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  if (!clientInstance || !isReady) {
    console.error('❌ WhatsApp Bot no está inicializado o no está listo.');
    return {
      success: false,
      error: 'Bot no inicializado. Ejecuta initWhatsAppBot() primero.'
    };
  }

  try {
    const chatId = formatPhoneNumber(phone);
    
    // Verificar que el número existe en WhatsApp
    const isRegistered = await clientInstance.isRegisteredUser(chatId);
    
    if (!isRegistered) {
      console.warn(`⚠️ El número ${phone} no está registrado en WhatsApp.`);
      return { success: false, error: 'Número no registrado en WhatsApp' };
    }

    await clientInstance.sendMessage(chatId, message);
    console.log(`✅ Mensaje enviado a ${phone}`);
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error enviando mensaje WhatsApp:', error?.message || error);
    return { success: false, error: error?.message || 'Error desconocido' };
  }
}

/**
 * Verifica si el bot está conectado y listo.
 */
export function isBotReady(): boolean {
  return isReady;
}

// ─────────────────────────────────────────────
// EJECUTAR COMO MICROSERVICIO INDEPENDIENTE
// ─────────────────────────────────────────────
// Si este archivo se ejecuta directamente (no importado),
// inicializa el bot y queda escuchando.
if (require.main === module) {
  console.log('🚀 Iniciando MORF WhatsApp Bot como servicio independiente...');
  initWhatsAppBot();
}
