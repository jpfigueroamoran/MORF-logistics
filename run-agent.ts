/**
 * MORF Logistics - WhatsApp Agent Runner
 * 
 * Este script inicializa el microservicio del Agente IA de WhatsApp.
 * Ejecuta este script en paralelo a tu servidor Next.js usando:
 * 
 * npx tsx run-agent.ts
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

console.log('🚀 Iniciando Microservicio de Mensajería MORF...');
console.log('Cargando credenciales y conectando dependencias...\n');

// Importar el agente inicializa la ejecución porque el código en agent.ts 
// ejecuta client.initialize() al final del archivo.
import './src/lib/whatsapp/agent';

// Manejo de errores no capturados para que el microservicio no muera silenciosamente
process.on('uncaughtException', (err) => {
  console.error('❌ Error no capturado (uncaughtException):', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Promesa rechazada no manejada (unhandledRejection):', reason);
});
