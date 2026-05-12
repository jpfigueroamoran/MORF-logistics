import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // RUTAS PROTEGIDAS
  const isDashboardRoute = pathname.startsWith('/dashboard');
  const isAdminOrMonitorRoute = pathname.startsWith('/admin') || pathname.startsWith('/monitor');

  if (isDashboardRoute || isAdminOrMonitorRoute) {
    // 1. Verificar Sesión Básica
    // Nota: En Firebase Auth puro (cliente), Next.js middleware no puede leer el state directamente.
    // Asumimos que al hacer login, guardaste un cookie llamado 'morf_session_role' o similar,
    // o un cookie 'session' genérico. Si no lo hay, asumes deslogueado.
    
    // Para propósitos de este Middleware Enterprise, leemos una cookie que el cliente debería setear:
    const userRoleCookie = request.cookies.get('user_role')?.value; // 'cliente', 'monitor', 'admin'
    const isAuthenticated = request.cookies.has('auth_token') || request.cookies.has('user_role');

    if (!isAuthenticated) {
      // Redirigir al login si no hay sesión
      return NextResponse.redirect(new URL('/login', request.url));
    }

    // 2. Control de Acceso Basado en Roles (RBAC) para Admin/Monitor
    if (isAdminOrMonitorRoute) {
      if (userRoleCookie !== 'admin' && userRoleCookie !== 'monitor') {
        // Un cliente intentando entrar a operaciones -> patearlo al dashboard
        console.warn(`Intento de acceso no autorizado a ${pathname} por rol: ${userRoleCookie}`);
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Aplica a todas las rutas bajo:
     * - /dashboard
     * - /admin
     * - /monitor
     */
    '/dashboard/:path*',
    '/admin/:path*',
    '/monitor/:path*'
  ]
};
