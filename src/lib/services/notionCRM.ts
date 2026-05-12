/**
 * ═══════════════════════════════════════════════════════════════
 * MORF Logistics - Notion CRM Service
 * ═══════════════════════════════════════════════════════════════
 * 
 * Helper aislado para inyectar leads en la base de datos CRM de Notion.
 * Se invoca desde logistics.ts (Server Action) después de Firebase y Resend.
 * 
 * Si Notion falla, el error se contiene aquí. Nunca bloquea el flujo principal.
 * 
 * Dependencia: @notionhq/client
 * Variables: NOTION_API_KEY, NOTION_DATABASE_ID
 * Costo: $0 (API gratuita ilimitada)
 * ═══════════════════════════════════════════════════════════════
 */

import { Client } from '@notionhq/client';

// Inicialización lazy: solo se instancia si las keys existen
const notion = process.env.NOTION_API_KEY
  ? new Client({ auth: process.env.NOTION_API_KEY })
  : null;

const DATABASE_ID = process.env.NOTION_DATABASE_ID || '';

// ─────────────────────────────────────────────
// TIPOS
// ─────────────────────────────────────────────
export interface NotionLeadData {
  nombre: string;           // Nombre del contacto
  empresa: string;          // Empresa / Forwarder
  email: string;            // Correo Corporativo
  telefono: string;         // Teléfono WhatsApp
  puerto: string;           // "Manzanillo" | "Lázaro Cárdenas"
  destino: string;          // Ciudad destino
  configuracion: string;    // "Tractocamión Sencillo" | "Tractocamión Full (Doble Articulado)"
  distancia_km: number;     // KM estimados
  precioEstimado: string;   // "$48,200 MXN" (display)
  precioPromedio: number;   // 48200 (numérico)
  tipoCarga?: string;       // "general" | "peligrosa" | "refrigerada" | "sobredimensionada"
  seguro?: string;          // "basico" | "premium" | "cobertura_total"
  maniobras?: string;       // "incluida" | "carga_descarga" | "crossdock"
}

export interface NotionResult {
  success: boolean;
  pageId?: string;
  error?: string;
}

// ─────────────────────────────────────────────
// CREAR LEAD EN NOTION
// ─────────────────────────────────────────────
/**
 * Crea una nueva página en la base de datos CRM de Notion.
 * 
 * MAPEO DE PROPIEDADES (debe coincidir con la BD de Notion):
 * - "Nombre del Contacto" → title
 * - "Empresa / Forwarder" → rich_text
 * - "Correo Corporativo"  → email
 * - "Teléfono WhatsApp"   → phone_number
 * - "Puerto de Origen"    → select
 * - "Destino Final"       → rich_text
 * - "Configuración de Equipo" → select
 * - "Distancia KM"        → number
 * - "Precio Estimado"     → rich_text
 * - "Precio Promedio"     → number
 * - "Tipo de Carga"       → select
 * - "Seguro"              → select
 * - "Maniobras"           → select
 * - "Estatus"             → select → "Nuevo Lead Caliente"
 */
export async function createNotionLead(lead: NotionLeadData): Promise<NotionResult> {
  // Guard: si no hay configuración, salir silenciosamente
  if (!notion || !DATABASE_ID) {
    console.warn('⚠️ Notion: NOTION_API_KEY o NOTION_DATABASE_ID no configuradas. Omitiendo CRM.');
    return { success: false, error: 'Notion no configurado' };
  }

  try {
    // Construir propiedades base (siempre presentes)
    const properties: Record<string, any> = {
      'Nombre del Contacto': {
        title: [{ text: { content: lead.nombre } }]
      },
      'Empresa / Forwarder': {
        rich_text: [{ text: { content: lead.empresa } }]
      },
      'Correo Corporativo': {
        email: lead.email
      },
      'Teléfono WhatsApp': {
        phone_number: lead.telefono
      },
      'Puerto de Origen': {
        select: { name: lead.puerto }
      },
      'Destino Final': {
        rich_text: [{ text: { content: lead.destino } }]
      },
      'Configuración de Equipo': {
        select: { name: lead.configuracion }
      },
      'Distancia KM': {
        number: lead.distancia_km
      },
      'Precio Estimado': {
        rich_text: [{ text: { content: lead.precioEstimado } }]
      },
      'Precio Promedio': {
        number: lead.precioPromedio
      },
      'Estatus': {
        select: { name: 'Nuevo Lead Caliente' }
      }
    };

    // Propiedades opcionales (solo si tienen valor)
    if (lead.tipoCarga && lead.tipoCarga !== 'general') {
      properties['Tipo de Carga'] = {
        select: { name: lead.tipoCarga === 'peligrosa' ? 'Peligrosa / HAZMAT' : lead.tipoCarga === 'refrigerada' ? 'Refrigerada' : 'Sobredimensionada' }
      };
    }

    if (lead.seguro && lead.seguro !== 'basico') {
      properties['Seguro'] = {
        select: { name: lead.seguro === 'premium' ? 'Premium' : 'Cobertura Total' }
      };
    }

    if (lead.maniobras && lead.maniobras !== 'incluida') {
      properties['Maniobras'] = {
        select: { name: lead.maniobras === 'carga_descarga' ? 'Carga + Descarga' : 'Cross-dock' }
      };
    }

    const response = await notion.pages.create({
      parent: { database_id: DATABASE_ID },
      icon: { type: 'emoji', emoji: '🚛' },
      properties
    });

    console.log('✅ Notion CRM: Lead registrado →', response.id);
    return { success: true, pageId: response.id };
  } catch (error: any) {
    console.error('❌ Notion CRM Error:', error?.message || error);
    return { success: false, error: error?.message || 'Error desconocido' };
  }
}

// ─────────────────────────────────────────────
// ACTUALIZAR ESTATUS (para Human Handoff)
// ─────────────────────────────────────────────
export async function updateNotionLeadStatus(
  pageId: string,
  nuevoEstatus: string
): Promise<NotionResult> {
  if (!notion) return { success: false, error: 'Notion no configurado' };

  try {
    await notion.pages.update({
      page_id: pageId,
      properties: {
        'Estatus': { select: { name: nuevoEstatus } }
      }
    });
    console.log(`✅ Notion: Estatus actualizado → "${nuevoEstatus}"`);
    return { success: true, pageId };
  } catch (error: any) {
    console.error('❌ Notion Update Error:', error?.message);
    return { success: false, error: error?.message };
  }
}
