/**
 * Gemini AI Message Generator
 * Genera mensajes de WhatsApp personalizados y profesionales usando Google Gemini.
 * Costo: $0 (gemini-2.0-flash tiene nivel gratuito generoso)
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export interface MessageContext {
  nombre: string;
  empresa: string;
  origen: string;
  destino: string;
  configuracion: string;
  precio: string;
  distancia_km: number;
  duracion_estimada: string;
}

/**
 * Genera un mensaje de WhatsApp personalizado usando Gemini.
 * Si Gemini falla, retorna un mensaje template de fallback.
 */
export async function generateWhatsAppMessage(context: MessageContext): Promise<string> {
  if (!process.env.GEMINI_API_KEY) {
    console.warn('⚠️ GEMINI_API_KEY no configurada. Usando mensaje template.');
    return generateFallbackMessage(context);
  }

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

    const prompt = `
Actúa como el estratega logístico B2B de "MORF Logistics", la operadora terrestre líder en retiro de contenedores desde puertos mexicanos.

CONTEXTO DEL LEAD:
- Cliente: ${context.nombre} de ${context.empresa}
- Ruta solicitada: ${context.origen} → ${context.destino}
- Distancia: ${context.distancia_km} km
- Configuración SCT: ${context.configuracion}
- Flete calculado: ${context.precio}
- Tiempo estimado en ruta: ${context.duracion_estimada}

INSTRUCCIONES:
1. Redacta un mensaje de WhatsApp directo, profesional y cálido.
2. Enfócate en la disponibilidad inmediata de equipo para esta semana.
3. Menciona brevemente que incluye rastreo satelital en tiempo real y Carta Porte digital.
4. Cierra con una pregunta que invite a confirmar la fecha de carga.
5. Máximo 3 párrafos cortos. Sin asteriscos para negritas. Sin saludo "Estimado" ni "Hola". Empieza directo con el nombre.
6. Usa emojis estratégicamente (máximo 3 en todo el mensaje).
7. El tono debe ser el de un ejecutivo de alto nivel que sabe exactamente lo que el cliente necesita.
`;

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    if (!text || text.trim().length < 20) {
      throw new Error('Respuesta vacía o muy corta de Gemini');
    }

    console.log('✅ Mensaje generado por Gemini AI');
    return text.trim();
  } catch (error: any) {
    console.error('❌ Error en Gemini AI:', error?.message || error);
    return generateFallbackMessage(context);
  }
}

/**
 * Template de fallback profesional cuando Gemini no está disponible.
 */
function generateFallbackMessage(ctx: MessageContext): string {
  return `${ctx.nombre}, buenas tardes. Soy el equipo de Operaciones de MORF Logistics.

Recibimos tu solicitud para mover carga desde ${ctx.origen} hacia ${ctx.destino} (${ctx.distancia_km} km). Ya evaluamos la ruta y la configuración ${ctx.configuracion} está disponible esta semana con un costo estimado de ${ctx.precio}. Incluye rastreo satelital 24/7 y Carta Porte digital.

¿Para qué fecha necesitas programar la carga? 🚛`;
}
