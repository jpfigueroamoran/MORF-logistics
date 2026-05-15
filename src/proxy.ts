import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const token = request.cookies.get('auth_token')?.value;
  const role  = request.cookies.get('user_role')?.value;

  // Sin sesión → login
  if (!token || !role) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // /dashboard → solo clientes
  if (pathname.startsWith('/dashboard') && role !== 'cliente') {
    return NextResponse.redirect(new URL('/monitor', request.url));
  }

  // /monitor → admin o administrativo (o monitor por retrocompatibilidad)
  if (pathname.startsWith('/monitor') && role !== 'admin' && role !== 'administrativo' && role !== 'monitor') {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // /admin → solo admin
  if (pathname.startsWith('/admin') && role !== 'admin') {
    const home = role === 'cliente' ? '/dashboard' : '/monitor';
    return NextResponse.redirect(new URL(home, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/admin/:path*',
    '/monitor/:path*',
  ],
};
