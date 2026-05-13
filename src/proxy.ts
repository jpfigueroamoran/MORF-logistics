import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isDashboardRoute = pathname.startsWith('/dashboard');
  const isAdminOrMonitorRoute = pathname.startsWith('/admin') || pathname.startsWith('/monitor');

  if (isDashboardRoute || isAdminOrMonitorRoute) {
    const userRoleCookie = request.cookies.get('user_role')?.value;
    const isAuthenticated = request.cookies.has('auth_token') || request.cookies.has('user_role');

    if (!isAuthenticated) {
      return NextResponse.redirect(new URL('/login', request.url));
    }

    if (isAdminOrMonitorRoute) {
      if (userRoleCookie !== 'admin' && userRoleCookie !== 'monitor') {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }
    }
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
