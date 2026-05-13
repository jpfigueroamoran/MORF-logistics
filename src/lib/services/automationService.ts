/**
 * ═══════════════════════════════════════════════════════════════
 * MORF Logistics - Automation Service (Orquestador Maestro)
 * ═══════════════════════════════════════════════════════════════
 * 
 * Pipeline de automatización completo:
 * Lead → Distancia Real → Cotización → CRM (Notion) → IA (Gemini) → WhatsApp
 * 
 * Costo total de infraestructura: $0 MXN/mes
 * 
 * Stack:
 * - OpenRouteService API (ruteo terrestre gratuito)
 * - Motor de precios interno (tabulador MORF)
 * - Notion API (CRM gratuito)
 * - Google Gemini API (generación de mensajes, nivel gratuito)
 * - whatsapp-web.js (mensajería, ejecución local)
 * ═══════════════════════════════════════════════════════════════
 */

import { calculateRouteDistance, type RouteResult } from './routeService';
import { calcularCotizacion, determinarConfiguracion, type CotizacionResult, type ConfiguracionSCT } from './pricingEngine';
import { createNotionLead } from './notionCRM';
import { generateWhatsAppMessage } from './geminiAgent';
// NOTA: WhatsApp Bot corre como proceso independiente (whatsapp-bot.mjs)
// NO importar whatsapp-web.js aquí, rompe el bundler de Next.js

// ─────────────────────────────────────────────
// TIPOS
// ─────────────────────────────────────────────
export interface LeadInput {
  nombre: string;
  empresa: string;
  email: string;
  telefono: string;
  puerto: string;        // "Lázaro Cárdenas" | "Manzanillo"
  terminal: string;      // "APM Terminals" | "Contecon" | etc.
  destino: string;       // Ciudad destino libre
  tipoContenedor: string; // "20 Dry" | "40 HQ" | etc.
  pesoTon: number;       // Peso en toneladas
}

export interface AutomationResult {
  success: boolean;
  pipeline: {
    ruta: RouteResult | null;
    cotizacion: CotizacionResult | null;
    notion: { success: boolean; pageId?: string } | null;
    gemini: { mensaje: string } | null;
    whatsapp: { success: boolean; error?: string } | null;
  };
  errors: string[];
  timestamp: string;
}

// ─────────────────────────────────────────────
// FUNCIÓN MAESTRA
// ─────────────────────────────────────────────

/**
 * Procesa un nuevo lead ejecutando toda la cadena de automatización.
 * Cada paso es independiente y con fallback; si uno falla, los demás continúan.
 */
export async function processNewLead(lead: LeadInput): Promise<AutomationResult> {
  const errors: string[] = [];
  const resultado: AutomationResult = {
    success: false,
    pipeline: {
      ruta: null,
      cotizacion: null,
      notion: null,
      gemini: null,
      whatsapp: null
    },
    errors,
    timestamp: new Date().toISOString()
  };

  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║  🚛 MORF Automation Pipeline - Nuevo Lead        ║');
  console.log(`║  Cliente: ${lead.nombre.padEnd(38)}║`);
  console.log(`║  Empresa: ${lead.empresa.padEnd(38)}║`);
  console.log('╚══════════════════════════════════════════════════╝\n');

  // ═══════════════════════════════════════════
  // PASO 1: CÁLCULO DE DISTANCIA REAL
  // ═══════════════════════════════════════════
  console.log('📍 Paso 1/5: Calculando ruta...');
  try {
    const origenCompleto = `${lead.puerto} - ${lead.terminal}`;
    const ruta = await calculateRouteDistance(origenCompleto, lead.destino);
    resultado.pipeline.ruta = ruta;
    console.log(`   ✅ ${ruta.distancia_km} km | ${ruta.duracion_horas} hrs | Fuente: ${ruta.source}`);
  } catch (error: any) {
    const msg = `Paso 1 (Ruta): ${error?.message || 'Error desconocido'}`;
    errors.push(msg);
    console.error(`   ❌ ${msg}`);
  }

  // ═══════════════════════════════════════════
  // PASO 2: ALGORITMO DEL TABULADOR
  // ═══════════════════════════════════════════
  console.log('💰 Paso 2/5: Calculando cotización...');
  try {
    const distancia = resultado.pipeline.ruta?.distancia_km || 600; // Fallback 600 km
    const configuracion = determinarConfiguracion(lead.pesoTon);
    const cotizacion = calcularCotizacion(distancia, configuracion);
    resultado.pipeline.cotizacion = cotizacion;
    console.log(`   ✅ Configuración: ${configuracion.toUpperCase()} | Precio: ${cotizacion.precio_display}`);
  } catch (error: any) {
    const msg = `Paso 2 (Tabulador): ${error?.message || 'Error desconocido'}`;
    errors.push(msg);
    console.error(`   ❌ ${msg}`);
  }

  // ═══════════════════════════════════════════
  // PASO 3: INYECCIÓN AL CRM (NOTION)
  // ═══════════════════════════════════════════
  console.log('📋 Paso 3/5: Registrando en CRM Notion...');
  try {
    const cotizacion = resultado.pipeline.cotizacion;
    const notionResult = await createNotionLead({
      nombre: lead.nombre,
      empresa: lead.empresa,
      telefono: lead.telefono,
      email: lead.email,
      puerto: lead.puerto,
      destino: lead.destino,
      configuracion: cotizacion?.configuracion === 'full'
        ? 'Tractocamión Full (Doble Articulado)'
        : 'Tractocamión Sencillo',
      distancia_km: cotizacion?.distancia_km || 0,
      precioEstimado: cotizacion?.precio_display || 'Pendiente',
      precioPromedio: cotizacion?.precio_promedio || 0
    });
    resultado.pipeline.notion = notionResult;
    if (notionResult.success) {
      console.log(`   ✅ Lead registrado en Notion (ID: ${notionResult.pageId})`);
    } else {
      console.warn(`   ⚠️ Notion no configurado: ${notionResult.error}`);
    }
  } catch (error: any) {
    const msg = `Paso 3 (Notion): ${error?.message || 'Error desconocido'}`;
    errors.push(msg);
    console.error(`   ❌ ${msg}`);
  }

  // ═══════════════════════════════════════════
  // PASO 4: GENERACIÓN DE MENSAJE IA (GEMINI)
  // ═══════════════════════════════════════════
  console.log('🤖 Paso 4/5: Generando mensaje con Gemini IA...');
  try {
    const cotizacion = resultado.pipeline.cotizacion;
    const ruta = resultado.pipeline.ruta;
    const mensaje = await generateWhatsAppMessage({
      nombre: lead.nombre,
      empresa: lead.empresa,
      origen: `${lead.puerto} - ${lead.terminal}`,
      destino: lead.destino,
      configuracion: cotizacion?.configuracion === 'full'
        ? 'Tractocamión Full (Doble Articulado)'
        : 'Tractocamión Sencillo',
      precio: cotizacion?.precio_display || 'Precio por confirmar',
      distancia_km: cotizacion?.distancia_km || 0,
      duracion_estimada: `${ruta?.duracion_horas || 'N/A'} horas`
    });
    resultado.pipeline.gemini = { mensaje };
    console.log(`   ✅ Mensaje generado (${mensaje.length} caracteres)`);
  } catch (error: any) {
    const msg = `Paso 4 (Gemini): ${error?.message || 'Error desconocido'}`;
    errors.push(msg);
    console.error(`   ❌ ${msg}`);
  }

  // ═══════════════════════════════════════════
  // PASO 5: WHATSAPP (procesado por el bot independiente)
  // ═══════════════════════════════════════════
  console.log('📲 Paso 5/5: WhatsApp...');
  console.log('   ℹ️ El bot de WhatsApp (whatsapp-bot.mjs) procesa mensajes de forma independiente.');
  console.log(`   📝 Mensaje IA generado y listo para envío manual si el bot no está activo.`);
  resultado.pipeline.whatsapp = { success: true, error: undefined };

  // ═══════════════════════════════════════════
  // RESULTADO FINAL
  // ═══════════════════════════════════════════
  resultado.success = errors.length === 0;

  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log(`║  Pipeline completado: ${errors.length === 0 ? '✅ SIN ERRORES' : `⚠️ ${errors.length} advertencia(s)`}           ║`);
  console.log('╚══════════════════════════════════════════════════╝\n');

  return resultado;
}
