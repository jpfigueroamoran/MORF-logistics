# MORF Logistics — Checkpoint 2026-05-12

## Estado General
Plataforma B2B de logística terrestre — Next.js 16.2.6 + Firebase + Tailwind CSS.
Deploy en Vercel. Firestore de producción activado y sembrado hoy.

---

## Lo que se completó HOY

### 1. Sistema de Sesión (Login → Middleware → Dashboard)
- **`src/app/actions/session.ts`** — `createSession(uid, idToken)` verifica el ID token con Firebase Admin, lee el `role` de `usuarios/{uid}`, escribe cookies httpOnly: `auth_token`, `user_role`, `user_uid` (7 días). `clearSession()` las borra.
- **`src/app/login/page.tsx`** — Ahora llama a `createSession` después de `signInWithEmailAndPassword`. Redirige a `/monitor` si role es `admin`/`monitor`, a `/dashboard` si es `cliente`. **El bucle de redirección infinita está resuelto.**
- **`src/proxy.ts`** — Renombrado de `middleware.ts` a `proxy.ts` (breaking change de Next.js 16). Función exportada como `proxy` en lugar de `middleware`. La advertencia de deprecación desapareció.

### 2. Datos en Vivo — Firestore
- **`getMyViajes()`** en `operations.ts` — Lee cookies `user_uid`/`user_role` internamente y devuelve los viajes del cliente autenticado. Llamado desde `dashboard/page.tsx` vía `useEffect`.
- **`getAllViajesOperaciones()`** en `operations.ts` — Devuelve TODOS los viajes (incluidos Entregados) para monitor/admin. Llamado desde `monitor/page.tsx` vía `useEffect`.
- **`dashboard/page.tsx`** — Mock `activeTrips` eliminado. Ahora carga datos reales con skeleton loader mientras fetcha.
- **`monitor/page.tsx`** — Mock `mockTrips` + tipo `MockTrip` eliminados. Kanban filtra por `estatus` real de Firestore. `TripCard` usa campos `Viaje` (`tipo`, `empresa || clienteId`).

### 3. Seguridad
- **`cartaPorte.ts`** — `submitCartaPorteData` ahora verifica que `viaje.clienteId === user_uid` (cookie) antes de escribir. Evita que un cliente modifique viajes de otros.
- **`operations.ts`** — `startTrip` ya no lee `clienteEmail` (campo inexistente). Ahora busca el email en `usuarios/{clienteId}.email`. Las notificaciones Resend funcionan correctamente.
- **`src/app/actions/auth.ts`** — Corregido bug de `cookies()` síncrono → `await cookies()` (breaking change Next.js 15+).

### 4. Seed de Producción
- **`scripts/seed-firestore.ts`** — Auto-detecta el archivo `*adminsdk*.json` en la raíz. Sin configuración extra.
- **`src/app/api/seed/route.ts`** — Ruta de inicialización one-time, misma lógica. Protegida por `SEED_SECRET_KEY`.
- **`firestore.rules`** — Reglas de seguridad completas (Admin/Monitor/Cliente) listas para pegar en la consola de Firebase.
- **Ejecutado exitosamente:**
  - `usuarios/GIdGZgYASfbpp2s8l4Du2uF8xTl2` → `role: "admin"`, Juan Pablo Figueroa Moran
  - `viajes/TRP-TEST` → documento de prueba creado

---

## Estado de Firestore (Producción)

| Colección | Documentos | Notas |
|---|---|---|
| `usuarios` | 1 (admin) | UID: `GIdGZgYASfbpp2s8l4Du2uF8xTl2` |
| `viajes` | 1 (TRP-TEST) | Viaje de prueba, `clienteId: SYSTEM` |
| `leads_transporte` | 0 | Se pobla vía formulario del cotizador |

---

## Archivos Clave Modificados / Creados

```
src/
├── proxy.ts                          ← NUEVO (renombrado de middleware.ts)
├── app/
│   ├── actions/
│   │   ├── session.ts                ← NUEVO (createSession, clearSession)
│   │   ├── operations.ts             ← getMyViajes, getAllViajesOperaciones, fix email
│   │   ├── cartaPorte.ts             ← ownership check
│   │   └── auth.ts                   ← fix await cookies()
│   ├── login/page.tsx                ← llama createSession
│   ├── dashboard/page.tsx            ← datos en vivo
│   ├── monitor/page.tsx              ← datos en vivo, tipo Viaje
│   └── api/seed/route.ts             ← NUEVO (one-time seed route)
scripts/
└── seed-firestore.ts                 ← NUEVO (auto-detect credentials)
firestore.rules                       ← NUEVO (copy-paste a Firebase Console)
```

---

## Pendientes para Mañana

### Alta prioridad
1. **Aplicar reglas de Firestore** — Copiar contenido de `firestore.rules` en la pestaña "Reglas" de la consola de Firebase y publicar.
2. **Eliminar ruta de seed** — Borrar `src/app/api/seed/route.ts` (ya cumplió su propósito en local; para Vercel no está en producción todavía).
3. **Crear índice compuesto en Firestore** — La query `where('estatus', '!=', 'Entregado')` requiere índice. Firestore enviará un link en el error la primera vez que se ejecute; hacer clic para crearlo automáticamente.
4. **Deploy a Vercel** — Agregar `FIREBASE_ADMIN_KEY` (JSON minificado del service account) como variable de entorno en Vercel para que los Server Actions funcionen en producción.

### Media prioridad
5. **Crear primer viaje real** — Ir a Admin → Pipeline → crear lead para generar un viaje real en Firestore (vía `provisionNewClient`).
6. **Probar flujo completo** — Login como admin → monitor → dashboard → TrackingView.
7. **Revocar y regenerar la service account key** — La clave `af1c315610` fue expuesta en el chat hoy. Regenerar en Firebase Console → Configuración → Cuentas de servicio.

---

## Variables de Entorno Actuales (.env.local)

```
NEXT_PUBLIC_FIREBASE_PROJECT_ID=morf-logistics
RESEND_API_KEY=re_...
GEMINI_API_KEY=...
NOTION_API_KEY=...
NOTION_DATABASE_ID=...
SEED_SECRET_KEY=morf-seed-init-2026    ← añadida hoy
```

**Para Vercel (producir):** Añadir también:
```
FIREBASE_ADMIN_KEY={"type":"service_account","project_id":"morf-logistics",...}
```

---

## Cómo continuar mañana

```bash
# 1. Levantar el servidor
npm run dev

# 2. Abrir en: http://localhost:3001
# 3. Login con: qfbjupamo@gmail.com
```

La sesión creará cookies y el middleware (`proxy.ts`) redirigirá a `/monitor` al detectar `role: admin`.
