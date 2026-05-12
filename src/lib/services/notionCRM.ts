/**
 * Notion CRM Service
 * Inyecta leads calificados como páginas en una base de datos de Notion.
 * Costo: $0 (API gratuita ilimitada para integraciones internas)
 */

import { Client } from '@notionhq/client';

const notion = new Client({
  auth: process.env.NOTION_API_KEY
});

const DATABASE_ID = process.env.NOTION_DATABASE_ID || '';

export interface NotionLeadData {
  nombre: string;
  empresa: string;
  telefono: string;
  email: string;
  ruta: string;           // "Lázaro Cárdenas → Querétaro"
  configuracion: string;  // "Tractocamión Sencillo" | "Full"
  distancia_km: number;
  precioEstimado: string; // "$38,000 - $44,000 MXN"
  precioPromedio: number;
}

/**
 * Crea una nueva página (registro) en la base de datos CRM de Notion.
 * 
 * IMPORTANTE: La base de datos en Notion debe tener estas propiedades (columnas):
 * - Nombre (title)
 * - Empresa (rich_text)
 * - Teléfono (phone_number)
 * - Email (email)
 * - Ruta (rich_text)
 * - Configuración (select)
 * - Distancia KM (number)
 * - Precio Estimado (rich_text)
 * - Precio Promedio (number)
 * - Estatus (select) → valores: "Nuevo Lead Caliente", "Contactado", "En Negociación", "Cerrado"
 */
export async function createNotionLead(lead: NotionLeadData): Promise<{ success: boolean; pageId?: string; error?: string }> {
  if (!process.env.NOTION_API_KEY || !DATABASE_ID) {
    console.warn('⚠️ NOTION_API_KEY o NOTION_DATABASE_ID no configuradas. Omitiendo CRM.');
    return { success: false, error: 'Notion no configurado' };
  }

  try {
    const response = await notion.pages.create({
      parent: { database_id: DATABASE_ID },
      icon: {
        type: 'emoji',
        emoji: '🚛'
      },
      properties: {
        // "Nombre" debe ser la propiedad de tipo "title" en tu base de datos
        'Nombre': {
          title: [
            {
              text: { content: lead.nombre }
            }
          ]
        },
        'Empresa': {
          rich_text: [
            {
              text: { content: lead.empresa }
            }
          ]
        },
        'Teléfono': {
          phone_number: lead.telefono
        },
        'Email': {
          email: lead.email
        },
        'Ruta': {
          rich_text: [
            {
              text: { content: lead.ruta }
            }
          ]
        },
        'Configuración': {
          select: {
            name: lead.configuracion
          }
        },
        'Distancia KM': {
          number: lead.distancia_km
        },
        'Precio Estimado': {
          rich_text: [
            {
              text: { content: lead.precioEstimado }
            }
          ]
        },
        'Precio Promedio': {
          number: lead.precioPromedio
        },
        'Estatus': {
          select: {
            name: 'Nuevo Lead Caliente'
          }
        }
      }
    });

    console.log('✅ Lead inyectado en Notion CRM:', response.id);
    return { success: true, pageId: response.id };
  } catch (error: any) {
    console.error('❌ Error al crear página en Notion:', error?.message || error);
    return { success: false, error: error?.message || 'Error desconocido' };
  }
}
