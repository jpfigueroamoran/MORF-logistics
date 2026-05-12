/**
 * WhatsApp Bot - ESTE ARCHIVO ES SOLO UN PLACEHOLDER
 * 
 * El bot real corre como proceso independiente desde:
 *   node whatsapp-bot.mjs  (en la raíz del proyecto)
 * 
 * NO importar whatsapp-web.js dentro de Next.js.
 * La librería requiere Puppeteer/Chromium que es incompatible
 * con el bundler de Next.js (Turbopack/Webpack).
 */

export function isBotReady(): boolean {
  return false;
}

export async function sendWhatsAppMessage(
  _phone: string,
  _message: string
): Promise<{ success: boolean; error?: string }> {
  console.log('ℹ️ WhatsApp: El bot corre como proceso separado (whatsapp-bot.mjs)');
  return { success: false, error: 'Bot runs as separate process' };
}
