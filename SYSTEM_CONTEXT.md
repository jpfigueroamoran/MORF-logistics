# MORF Logistics — System Context Dump v2.0
## Documento de Traspaso Técnico (Tech Lead → Gemini)
**Fecha:** 2026-05-15 | **Estado:** Producción activa, cero mock data

---

## 1. Stack y Arquitectura Central

### Versiones clave
| Capa | Tecnología | Versión |
|---|---|---|
| Framework | Next.js App Router | **16.2.6** (Turbopack) |
| Runtime | Node.js | 20.x (Vercel Fluid Compute) |
| Firebase Admin | firebase-admin | ^12.x |
| Firebase Client | firebase (JS SDK) | ^10.x |
| Estilos | Tailwind CSS | ^3.x |
| Email | Resend | ^3.x |
| Gráficas | Recharts | ^2.x |
| Bot WhatsApp | whatsapp-web.js + puppeteer | ^1.x |
| LLM | @google/generative-ai (Gemini) | ^0.x — modelo `gemini-2.0-flash-lite` |
| ORM/DB | Firestore (Firebase Admin SDK) | — |

### CRÍTICO — Next.js 16 Breaking Changes
- **`"use server"` files SOLO pueden exportar `async function`.** No re-exportes constantes, tipos o interfaces desde un archivo `"use server"`. Esto provoca un error fatal de compilación. Toda constante compartida va en `src/lib/tripConstants.ts` (archivo sin directiva `"use server"`).
- `cookies()` retorna una `Promise` — siempre `await cookies()`.
- App Router exclusivamente: no existe `pages/`. Todo en `src/app/`.

### Sistema de Sesiones (tres cookies httpOnly)
Las cookies se establecen en `src/app/api/auth/login/route.ts` tras verificar el `idToken` de Firebase Auth con `admin.auth().verifyIdToken()`.

| Cookie | Valor | Uso |
|---|---|---|
| `auth_token` | Firebase ID Token | Prueba de autenticación |
| `user_role` | `'cliente' \| 'monitor' \| 'admin'` | RBAC en middleware y Server Actions |
| `user_uid` | UID de Firebase Auth | Lookup de datos del usuario |

### Cómo fluye la autenticación
```
Browser → Next.js Middleware (proxy.ts) → verifica cookie auth_token/user_role
                ↓                                         ↓
      Redirige a /login               Permite pasar la request
                                               ↓
                                  Server Action "use server"
                                  await cookies() → getSessionInfo()
                                  Valida role antes de leer Firestore
```

### `src/proxy.ts` — Middleware de enrutamiento y RBAC
```typescript
// Rutas protegidas y sus permisos:
// /dashboard → solo role === 'cliente'
// /monitor   → role === 'admin' || 'monitor'
// /admin     → role === 'admin' únicamente
// Sin token  → redirect /login

export function proxy(request: NextRequest) {
  const token = request.cookies.get('auth_token')?.value;
  const role  = request.cookies.get('user_role')?.value;
  if (!token || !role) return NextResponse.redirect(new URL('/login', request.url));
  if (pathname.startsWith('/dashboard') && role !== 'cliente')  → redirect /monitor
  if (pathname.startsWith('/monitor')   && role !== 'admin' && role !== 'monitor') → redirect /dashboard
  if (pathname.startsWith('/admin')     && role !== 'admin')    → redirect según role
  return NextResponse.next();
}
export const config = { matcher: ['/dashboard/:path*', '/admin/:path*', '/monitor/:path*'] };
```

### `src/lib/firebaseAdmin.ts` — Firebase Admin singleton
```typescript
// Inicializa firebase-admin UNA SOLA VEZ (guard: admin.apps.length)
// Lee FIREBASE_ADMIN_KEY desde env (JSON del service account)
// Strips UTF-8 BOM que PowerShell inyecta: raw.replace(/^/, '').trim()
// Fallback: applicationDefault() si la key no está presente
export { admin };
export const db = admin.firestore();
```

---

## 2. Estado de la Base de Datos (Firestore Schema)

### Colecciones activas
```
viajes/                      ← trips operativos (CRUD completo)
  {viajeId}/
    bitacora/                ← subcolección (notas del monitor)
      {notaId}

usuarios/                    ← perfiles de usuarios (cliente/monitor/admin)
  {uid}

leads_transporte/            ← pipeline B2B compartido (web + bot WhatsApp)
  {leadId}

whatsapp_chats/              ← historial de conversaciones del bot
  {phoneNumber}
```

### Colección `viajes/{viajeId}`
```typescript
// Interfaz TypeScript canónica (src/app/actions/operations.ts)
export interface Viaje {
  id: string;                          // Firestore document ID
  clienteId: string;                   // UID del usuario en colección 'usuarios'
  empresa?: string;
  origen: string;
  destino: string;
  contenedor: string;
  estatus: string;                     // Ver TRIP_STATUSES abajo
  progreso: number;                    // 0-100
  eta: string;                         // Fecha ETA como string ISO o humano
  tipo: 'Sencillo' | 'Full';
  alerta?: string | null;              // Texto libre → dispara push WA cuando cambia
  cartaPorteUrl?: string | null;       // URL pública del PDF Carta Porte
  cuentaEspejoUrl?: string | null;     // URL del iframe GPS (cuenta espejo)
  datosCartaPorte?: {                  // Rellenado por el cliente en CartaPorteForm
    origen: { razonSocial: string; rfc: string; cp: string };
    destino: { razonSocial: string; rfc: string; cp: string };
    carga: { descripcion: string; pesoBruto: number; valorDeclarado: number };
    fechaVencimientoDiasLibres: string; // "YYYY-MM-DD" — clave para semáforo urgencia
    facturaFileName?: string;
  } | null;
  createdAt?: string | null;           // Firestore Timestamp → serializado a ISO
  fechaSalidaReal?: string | null;     // Timestamp → ISO; se graba en startTrip()
  // Campos operativos del bot (no en interfaz UI):
  updatedByBot?: boolean;              // true cuando el bot escribe — evita feedback loop
  notificaciones?: Record<string, string>; // { "En Tránsito": "2026-05-15T10:00:00Z" }
  expedienteEnviado?: boolean;
  estatusExpediente?: string;
  updatedAt?: FirebaseFirestore.Timestamp;
}
```

### Subcolección `viajes/{viajeId}/bitacora/{notaId}`
```typescript
export interface Nota {
  id: string;
  texto: string;      // Contenido de la nota (puede tener prefijo "🚨 INCIDENTE: ...")
  autor: string;      // Nombre del monitor/admin, lookup desde 'usuarios'
  createdAt: string | null; // ISO string
}
```

### Colección `usuarios/{uid}`
```typescript
export interface Usuario {
  id: string;   // = Firebase Auth UID
  empresa: string;
  email: string;
  nombre: string;
  role: 'cliente' | 'monitor' | 'admin';
  telefono?: string;  // Usado por el bot para encontrar el WA del cliente
  createdAt?: FirebaseFirestore.Timestamp;
}
```

### Colección `leads_transporte/{leadId}`
Compartida entre el pipeline B2B de la web y el bot de WhatsApp. Es el nexo de unión.
```
{
  telefono: string;           // Clave de búsqueda del bot (format: "3312345678" sin +)
  nombre?: string;
  empresa?: string;
  email?: string;
  origen?: string;
  destino?: string;
  config?: string;            // 'Full' | 'Sencillo'
  pesoTon?: number;
  tipoContenedor?: string;
  tarifaCotizada?: number;
  botActive: boolean;         // false = bot silenciado (handoff activo)
  clienteId?: string;         // Si existe → lead convertido a cliente con UID de Auth
  estatus: string;            // 'Prospecto Calificado', 'Atención Humana Requerida', etc.
  notionPageId?: string;      // Referencia al CRM Notion (opcional)
  ultimaInteraccion: Timestamp;
  creadoAt: Timestamp;
}
```

### Colección `whatsapp_chats/{phoneNumber}`
```
{
  phoneNumber: string;
  botActive: boolean;         // false = bot silenciado para este número
  handoffReason?: string;
  messages: Array<{           // Últimas N interacciones (arrayUnion)
    role: 'user' | 'bot';
    content: string;
    timestamp: Date;
  }>;
  updatedAt: Timestamp;
}
```

### `src/lib/tripConstants.ts` — Módulo compartido de constantes
```typescript
// ESTE ARCHIVO NO TIENE "use server" — puede importarse desde cualquier contexto
export const TRIP_STATUSES = [
  'En asignación de unidad',
  'Cargando en Terminal',
  'En Tránsito',
  'Entregado',
  'Cancelado',
] as const;

export type TripStatus = typeof TRIP_STATUSES[number];
```

**Regla de importación crítica:**
- `src/lib/whatsapp/agent.ts` → importa desde `'../tripConstants'`
- `src/app/actions/onboarding.ts` → importa desde `'@/lib/tripConstants'`
- `src/app/monitor/page.tsx` → importa desde `'@/lib/tripConstants'`
- `src/app/actions/operations.ts` → **NO re-exporta** TRIP_STATUSES (rompería la constraint de `"use server"`)

---

## 3. Hito Actual — Estado del Código

### Zero mock data
Todas las colecciones de Firestore son lecturas/escrituras en vivo:
- `getMyViajes()` → lee `viajes` filtrado por `clienteId` del uid de sesión
- `getAllViajesOperaciones()` → lee toda la colección `viajes` (rol monitor/admin)
- `getLeadsFromFirestore()` → lee `leads_transporte` donde `botActive == true` y sin `clienteId`
- `getConversionStats()` → agrega `leads_transporte` + `viajes` en tiempo real

El único dato estático que sobrevive en `dashboard/page.tsx` es el array `monthlyVolume` para el gráfico de área de tendencia (dato visual estático, no operativo).

### Pipeline B2B + Bot WhatsApp comparten `leads_transporte`
```
Bot WA recibe cotización → upsertLead() escribe/actualiza leads_transporte
                                    ↓
Admin en /admin?tab=pipeline → getLeadsFromFirestore() lee esos mismos documentos
                                    ↓
Admin hace clic "Convertir" → provisionNewClient() crea Firebase Auth + usuarios/{uid}
                               y actualiza leads_transporte.{leadId}.clienteId = uid
                                    ↓
Bot WA consulta → findClientTrips() busca por telefono en leads_transporte → obtiene clienteId
                                                                           → consulta viajes por clienteId
```

---

## 4. Implementación Completa (Todo ya está en producción)

### A. `src/lib/tripConstants.ts` ✅ Existe
Ver sección 2. Archivo puro TS, sin dependencias de Next.js.

### B. `src/lib/whatsapp/agent.ts` ✅ Completo

**Arquitectura de 3 stages:**
1. `classifyIntent()` → Gemini (JSON mode) clasifica intent + extrae entidades
2. `runBusinessEngine()` → TypeScript determinista: pricing engine, Firestore lookups, validaciones
3. `generateResponse()` → Gemini con contexto inyectado (no inventa precios ni datos)

**Intents soportados:**
`'cotizacion' | 'negociacion' | 'seguimiento' | 'consulta' | 'actualizacion' | 'soporte' | 'saludo' | 'otro'`

**`consulta` intent** — responde a "estatus", "dónde está mi carga", "mi viaje", o un ID de viaje:
```typescript
if (entities.viajeId && (intent.intent === 'consulta' || intent.intent === 'seguimiento')) {
  const trip = await findTripById(entities.viajeId, phoneNumber); // verifica ownership
  trips = trip ? [trip] : [];
}
```

**Listener Firestore para push proactivo:**
```typescript
function startFirestoreListener(waClient: Client): void {
  // Se llama en client.on('ready')
  // Primera snapshot: solo inicializa stateCache, NO envía notificaciones
  // Cambios posteriores (type === 'modified'):
  //   - Ignora si updatedByBot === true (evita feedback loop)
  //   - Detecta cambio en alerta → envía push "🚨 MORF Alert: ..."
  //   - Detecta cambio en estatus a NOTIFY_STATUSES → dedup doble lock → push + log
}

const NOTIFY_STATUSES = ['Cargando en Terminal', 'En Tránsito', 'Entregado'] as const;
```

**Doble lock anti-duplicados:**
```typescript
// Lock 1 — en memoria (mismo proceso, reinicio limpia)
const pendingNotifications = new Set<string>(); // key: "${viajeId}::${estatus}"

// Lock 2 — en Firestore (persiste entre reinicios del bot)
// Antes de enviar: if (notifLog[newEstatus]) → skip
// Después de enviar:
await db.collection('viajes').doc(doc.id).update({
  [`notificaciones.${newEstatus}`]: new Date().toISOString(),
});
// Este write tiene updatedByBot: true implícito via stateCache ya actualizado
```

**Normalización de teléfono a WhatsApp:**
```typescript
function normalizePhoneToWA(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const withCountry = digits.startsWith('52') ? digits : `52${digits}`;
  return `${withCountry}@c.us`;
}
```

**Lookup de teléfono del cliente:**
```typescript
async function getClientPhoneForTrip(clienteId: string): Promise<string | null> {
  // 1. usuarios/{clienteId}.telefono
  // 2. leads_transporte where clienteId == clienteId → .telefono
  // Retorna null si no encuentra
}
```

**Handoff:** Cuando `biz.shouldHandoff === true`:
- Responde mensaje de handoff al cliente
- `whatsapp_chats/{phone}.botActive = false`
- `leads_transporte/{leadId}.botActive = false`
- Actualiza Notion si `notionPageId` existe

### C. Dashboards UI/UX ✅ Completo

#### Dashboard Cliente (`src/app/dashboard/page.tsx`)

**Semáforo urgencia días libres:**
```typescript
function getUrgencyColor(viaje: Viaje): { border: string; label: string } | null {
  const msLeft = new Date(viaje.datosCartaPorte?.fechaVencimientoDiasLibres).getTime() - Date.now();
  const hoursLeft = msLeft / (1000 * 60 * 60);
  if (hoursLeft < 0)  → 'border-2 border-red-500 animate-pulse bg-red-50' + '🚨 Días libres vencidos'
  if (hoursLeft < 48) → 'border-2 border-red-400 animate-pulse bg-red-50' + '🚨 Vence en Xh — retira urgente'
  if (hoursLeft < 96) → 'border-2 border-yellow-400 bg-yellow-50'         + '⚠️ Vence en Xd — planifica retiro'
  // null si no hay fecha o > 96h
}
```

**Widget ahorro dinámico:**
```typescript
function calcularAhorros(viajes: Viaje[], costoPorDia: number) {
  // Filtra estatus === 'Entregado'
  // Compara fechaSalidaReal vs datosCartaPorte.fechaVencimientoDiasLibres
  // dias = Math.floor((vencimiento - salida) / 86400000)
  // Solo cuenta si dias > 0 (entregado antes del vencimiento)
}
```

**Bóveda de documentos:** Muestra links a `cartaPorteUrl` y `datosCartaPorte.facturaFileName` dentro de cada trip card si existen.

**Vista activa vs histórico:**
```typescript
const activeTrips = trips.filter(t => t.estatus !== 'Entregado' && t.estatus !== 'Cancelado');
// activeTrips → sección "Operación en Tránsito"
// trips (todos) → calcularAhorros() (solo usa los Entregados internamente)
```

#### Dashboard Monitor (`src/app/monitor/page.tsx`)

**Checklist de despacho (5 ítems, todos obligatorios):**
```typescript
const CHECKLIST_ITEMS = [
  { id: 'fiscal',  label: 'Documentación Fiscal: Carta Porte / Complemento timbrado' },
  { id: 'aduanal', label: 'Despacho Aduanero: DODA / PITA / Boleta de salida validada' },
  { id: 'sellos',  label: 'Seguridad de Carga: Sellos físicos coinciden con los declarados' },
  { id: 'vial',    label: 'Seguridad Vial: Inspección 360° y Chofer con EPP completo' },
  { id: 'gps',     label: 'Telemetría: Señal GPS verificada y transmitiendo' },
] as const;

const allChecked = CHECKLIST_ITEMS.every(item => checklist[item.id]);
// El botón "Iniciar Ruta" tiene disabled={isStartingTrip || !allChecked}
```

**Botón "Reportar Incidente" (En Tránsito):**
La cadena completa para disparar el push WA:
```
Monitor escribe incidente → handleReportIncident() → Promise.all([
  addNotaViaje(viajeId, "🚨 INCIDENTE: " + texto),      // escribe bitácora
  updateViajeStatus(viajeId, estatus, eta, role, progreso, texto) // sets alerta field
]) → Firestore emite change event → startFirestoreListener detecta alerta cambiada
   → sendProactiveMessage() → WA push al cliente
```
El campo `alerta` en `updateViajeStatus` NO incluye `updatedByBot: true` (lo escribe la Server Action del lado web), por lo que el listener lo procesa normalmente.

**Vista de Flota:**
```typescript
const fleetTrips = enTransito.filter(t => t.cuentaEspejoUrl);
// Grid CSS adaptativo:
// 1 unidad  → grid-cols-1
// 2 unidades → grid-cols-2
// 3+         → grid-cols-2 xl:grid-cols-3
// Cada celda: header con ID + ruta + <iframe src={cuentaEspejoUrl} />
```

#### Dashboard Admin (`src/app/admin/page.tsx`)

**4 KPI cards en tab Pipeline:**
```typescript
// Datos de getConversionStats():
export interface ConversionStats {
  totalLeads: number;       // todos los docs en leads_transporte
  convertidos: number;      // docs donde clienteId existe
  pendientes: number;       // totalLeads - convertidos
  tasaConversion: number;   // Math.round(convertidos / totalLeads * 100)
  viajesEsteMes: number;    // viajes donde createdAt >= startOfMonth
}

// Carga paralela en useEffect del tab 'pipeline':
Promise.all([getLeadsFromFirestore(), getConversionStats()])
```

### D. Servidor de Acciones (`src/app/actions/operations.ts`) — Server Actions clave

| Función | Rol requerido | Qué hace |
|---|---|---|
| `getSessionInfo()` | ninguno | Lee cookies uid + role |
| `getMyViajes()` | cliente | Viajes del uid autenticado |
| `getAllViajesOperaciones()` | monitor/admin | Todos los viajes |
| `updateViajeStatus(viajeId, estatus, eta, role, progreso?, alerta?)` | monitor/admin | Actualiza viaje; si `alerta` es string → dispara listener WA |
| `startTrip(viajeId, trackingUrl, role)` | monitor/admin | Estatus → 'En Tránsito', graba `fechaSalidaReal`, envía email vía Resend |
| `addNotaViaje(viajeId, texto)` | monitor/admin | Escribe en subcolección `bitacora` |
| `getNotasViaje(viajeId)` | monitor/admin | Lee bitácora (limit 50, desc) |
| `attachDocumentos(viajeId, cartaPorteUrl, cuentaEspejoUrl, role)` | monitor/admin | Adjunta URLs |
| `sendExpedienteToCarrier(viajeId)` | admin | Email HTML completo al transportista vía Resend |
| `createClienteDirecto(...)` | admin | Crea Firebase Auth user + doc en `usuarios` |
| `getUsuarios()` | admin | Lista todos los usuarios |
| `getLeadsFromFirestore()` | admin | Leads activos sin clienteId |
| `getConversionStats()` | admin | KPIs del pipeline B2B |

**Onboarding B2B** (`src/app/actions/onboarding.ts`):
- `provisionNewClient(leadData)` — crea user en Firebase Auth (o reutiliza existente), crea `viaje` inicial con `estatus: TRIP_STATUSES[0]` ('En asignación de unidad'), actualiza `leads_transporte.{leadId}.clienteId`, envía email de bienvenida vía Resend.

---

## 5. Nomenclatura y Convenciones

### Campos Firestore críticos (exactamente como están en la DB)
```
viajes/{id}:
  estatus                          → string, uno de TRIP_STATUSES
  alerta                           → string | null — trigger WA push cuando cambia
  cuentaEspejoUrl                  → string | null — URL iframe GPS
  cartaPorteUrl                    → string | null — PDF público
  fechaSalidaReal                  → Timestamp → ISO (grabado en startTrip)
  progreso                         → number 0-100
  clienteId                        → string (Firebase Auth UID)
  updatedByBot                     → boolean — escrituras del bot, ignoradas por listener
  notificaciones                   → { [estatus]: ISO string } — log anti-duplicados
  datosCartaPorte.fechaVencimientoDiasLibres → "YYYY-MM-DD" — semáforo urgencia
  datosCartaPorte.facturaFileName  → string — nombre del archivo factura

leads_transporte/{id}:
  telefono                         → "3312345678" (sin +, sin espacios)
  clienteId                        → string | undefined — undefined = no convertido
  botActive                        → boolean — false = handoff activo
  notionPageId                     → string | undefined — referencia CRM Notion

usuarios/{uid}:
  role                             → 'cliente' | 'monitor' | 'admin'
  telefono                         → string — usado por bot para push WA
```

### Convenciones de código
- **Serialización de Timestamps:** Función local `toISO(v: any): string | null` — verifica `typeof v.toDate === 'function'` antes de llamarlo. Patrón usado en `serializeViaje()` y `getNotasViaje()`.
- **Server Actions retornan:** `{ success: boolean; data?: T; error?: string }` — nunca lanzan excepciones al cliente.
- **IDs de WhatsApp:** formato `521234567890@c.us`. La función `normalizePhoneToWA()` en `agent.ts` garantiza esto.
- **Modelo Gemini activo:** `gemini-2.0-flash-lite` (free tier agotado en `gemini-2.0-flash`). El parámetro `responseMimeType: 'application/json'` se usa en el classifier; el responder NO lo usa.
- **Bot entry point:** `src/lib/whatsapp/agent.ts` se ejecuta standalone con `node whatsapp-bot.mjs`. No se importa en el runtime de Next.js.
- **Paths de alias:** `@/` = `src/` (configurado en `tsconfig.json`).

### Variables de entorno requeridas (`.env.local`)
```
FIREBASE_ADMIN_KEY={"type":"service_account",...}  ← JSON completo, nunca loggear
NEXT_PUBLIC_FIREBASE_PROJECT_ID=morf-logistics-xxx
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
GEMINI_API_KEY=...
RESEND_API_KEY=re_...
NOTION_API_KEY=...                                  ← opcional, para CRM
```

### Rutas de archivos clave
```
src/
├── proxy.ts                              ← Middleware RBAC (enrutamiento por rol)
├── lib/
│   ├── firebaseAdmin.ts                  ← Singleton Firebase Admin
│   ├── tripConstants.ts                  ← TRIP_STATUSES compartido (sin "use server")
│   ├── whatsapp/
│   │   └── agent.ts                      ← Bot standalone (no se importa en Next.js)
│   └── services/
│       ├── pricingEngine.ts              ← Motor de tarifas determinista
│       ├── routeService.ts               ← Cálculo de distancias
│       └── notionCRM.ts                  ← Actualización de estado en Notion
├── app/
│   ├── actions/
│   │   ├── operations.ts                 ← Server Actions principales (CRUD viajes)
│   │   ├── onboarding.ts                 ← provisionNewClient() flujo B2B
│   │   └── invitaciones.ts              ← Links de acceso temporal para clientes
│   ├── dashboard/page.tsx                ← Dashboard cliente (semáforo, ahorros, bóveda)
│   ├── monitor/page.tsx                  ← Dashboard monitor (kanban, checklist, flota)
│   ├── admin/page.tsx                    ← Dashboard admin (pipeline B2B, KPIs)
│   ├── login/page.tsx                    ← Autenticación Firebase Client SDK
│   └── api/
│       └── auth/
│           └── login/route.ts            ← Verifica idToken → set cookies httpOnly
└── components/
    ├── CartaPorteForm.tsx                 ← Formulario cliente para datosCartaPorte
    └── TrackingView.tsx                   ← Vista de rastreo embebida
```

---

## 6. Pendiente — Score de Transportista (NO implementado)

La única tarea solicitada que aún no existe:

> Agregar un campo `calificacion` a los usuarios con rol transportista (si existen) o a registros de unidades, basado en cumplimiento de ETA.

**Obstáculos identificados:**
1. El tipo `UserRole` solo tiene `'cliente' | 'monitor' | 'admin'` — no existe rol `transportista`.
2. No hay colección `unidades` en Firestore.
3. Los datos de ETA compliance están implícitos en el campo `eta` de cada `viaje` (string libre), no hay fecha ETA estructurada para comparar con `fechaSalidaReal`.

**Decisión pendiente antes de implementar:** ¿Se añade `transportista` como cuarto rol, o la calificación se asocia a la empresa transportista (string) presente en los viajes?
