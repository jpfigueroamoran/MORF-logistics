/**
 * Actualiza la BD de Notion con las propiedades correctas para MORF CRM.
 * Ejecución: node setup-notion-crm.mjs
 */

import { Client } from '@notionhq/client';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const notion = new Client({ auth: process.env.NOTION_API_KEY });
const DB_ID = process.env.NOTION_DATABASE_ID;

async function setup() {
  console.log('🔧 Actualizando propiedades del CRM en Notion...\n');

  if (!DB_ID) {
    console.error('❌ NOTION_DATABASE_ID no encontrado en .env.local');
    return;
  }

  // Actualizar título de la BD
  await notion.databases.update({
    database_id: DB_ID,
    title: [{ type: 'text', text: { content: 'CRM MORF Logistics' } }],
    icon: { type: 'emoji', emoji: '🚛' },
    properties: {
      'Nombre del Contacto': { title: {} },
      'Empresa / Forwarder': { rich_text: {} },
      'Correo Corporativo': { email: {} },
      'Teléfono WhatsApp': { phone_number: {} },
      'Puerto de Origen': {
        select: {
          options: [
            { name: 'Lázaro Cárdenas', color: 'blue' },
            { name: 'Manzanillo', color: 'green' }
          ]
        }
      },
      'Destino Final': { rich_text: {} },
      'Configuración de Equipo': {
        select: {
          options: [
            { name: 'Tractocamión Sencillo', color: 'blue' },
            { name: 'Tractocamión Full (Doble Articulado)', color: 'purple' }
          ]
        }
      },
      'Distancia KM': { number: { format: 'number' } },
      'Precio Estimado': { rich_text: {} },
      'Precio Promedio': { number: { format: 'mexican_peso' } },
      'Tipo de Carga': {
        select: {
          options: [
            { name: 'General', color: 'default' },
            { name: 'Peligrosa / HAZMAT', color: 'red' },
            { name: 'Refrigerada', color: 'blue' },
            { name: 'Sobredimensionada', color: 'orange' }
          ]
        }
      },
      'Seguro': {
        select: {
          options: [
            { name: 'Básico', color: 'default' },
            { name: 'Premium', color: 'yellow' },
            { name: 'Cobertura Total', color: 'green' }
          ]
        }
      },
      'Maniobras': {
        select: {
          options: [
            { name: 'Terminal (Incluida)', color: 'default' },
            { name: 'Carga + Descarga', color: 'blue' },
            { name: 'Cross-dock', color: 'purple' }
          ]
        }
      },
      'Estatus': {
        select: {
          options: [
            { name: 'Nuevo Lead Caliente', color: 'red' },
            { name: 'Contactado', color: 'yellow' },
            { name: 'En Negociación', color: 'orange' },
            { name: 'Atención Humana Requerida', color: 'pink' },
            { name: 'Cerrado Ganado', color: 'green' },
            { name: 'Cerrado Perdido', color: 'gray' }
          ]
        }
      }
    }
  });

  console.log('✅ Base de datos CRM actualizada con todas las propiedades.');
  console.log('📋 Propiedades configuradas:');
  console.log('   - Nombre del Contacto (title)');
  console.log('   - Empresa / Forwarder (rich_text)');
  console.log('   - Correo Corporativo (email)');
  console.log('   - Teléfono WhatsApp (phone_number)');
  console.log('   - Puerto de Origen (select)');
  console.log('   - Destino Final (rich_text)');
  console.log('   - Configuración de Equipo (select)');
  console.log('   - Distancia KM (number)');
  console.log('   - Precio Estimado (rich_text)');
  console.log('   - Precio Promedio (number/MXN)');
  console.log('   - Tipo de Carga (select)');
  console.log('   - Seguro (select)');
  console.log('   - Maniobras (select)');
  console.log('   - Estatus (select)');
  console.log('\n🎯 ¡CRM listo para producción!');
}

setup().catch(err => console.error('❌ Error:', err.message));
