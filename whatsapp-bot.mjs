/**
 * MORF Logistics — WhatsApp Bot Launcher
 *
 * Este archivo es un launcher para el agente TypeScript.
 * El agente real está en: src/lib/whatsapp/agent.ts
 *
 * Ejecución: node whatsapp-bot.mjs
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const agentPath = join(__dirname, 'src', 'lib', 'whatsapp', 'agent.ts');

console.log('🚀 Iniciando MORF WhatsApp Agent v3.0...');
console.log(`📁 Agent: ${agentPath}`);

const proc = spawn('npx', ['tsx', agentPath], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env },
  cwd: __dirname,
});

proc.on('error', (err) => {
  console.error('❌ No se pudo iniciar el agente:', err.message);
  process.exit(1);
});

proc.on('exit', (code) => {
  process.exit(code ?? 0);
});
