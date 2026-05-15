"use client";

import { useState, useEffect } from 'react';
import { Clock, LayoutDashboard, LogOut, Menu, X, LifeBuoy, User } from 'lucide-react';
import NotificationBell from '@/components/NotificationBell';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { auth } from '@/lib/firebase';
import { signOut } from 'firebase/auth';
import { clearSession } from '@/app/actions/session';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userDisplayName, setUserDisplayName] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    setUserDisplayName(auth.currentUser?.displayName ?? null);
    setUserEmail(auth.currentUser?.email ?? null);
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
    await clearSession();
    router.push('/login');
  };

  const menuItems = [
    { icon: LayoutDashboard, label: 'Mis Viajes', href: '/dashboard' },
    { icon: Clock, label: 'Histórico', href: '/dashboard/history' },
    { icon: LifeBuoy, label: 'Soporte', href: '/dashboard/support' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex font-inter text-slate-900">

      {/* Sidebar — Desktop: sticky, full height */}
      <aside className="hidden lg:flex w-72 flex-col bg-white border-r border-slate-200 sticky top-0 h-screen shrink-0">
        <div className="p-8 border-b border-slate-100">
          <Link href="/" className="flex items-center gap-2">
            <span className="font-montserrat font-extrabold text-2xl tracking-tight">MORF</span>
            <span className="font-montserrat text-xl text-slate-500">Logistics</span>
          </Link>
        </div>

        <nav className="flex-1 py-6 px-4 space-y-2">
          {menuItems.map((item) => (
            <Link key={item.label} href={item.href}>
              <div className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium ${
                pathname === item.href
                  ? 'bg-[#7C3AED]/10 text-[#7C3AED]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}>
                <item.icon className="w-5 h-5" />
                {item.label}
              </div>
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2">
          <div className="flex justify-center lg:justify-start px-2 py-1">
            <NotificationBell variant="dark" />
          </div>
          {(userDisplayName || userEmail) && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
              <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-purple-600" />
              </div>
              <div className="overflow-hidden min-w-0">
                {userDisplayName && (
                  <p className="text-sm font-semibold text-slate-800 truncate">{userDisplayName}</p>
                )}
                <p className="text-xs text-slate-400 truncate">{userEmail}</p>
              </div>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-500 hover:bg-red-50 hover:text-red-600 transition-all font-medium cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
            Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Mobile — fixed top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 z-50 flex items-center justify-between px-4">
        <span className="font-montserrat font-extrabold text-xl">MORF</span>
        <div className="flex items-center gap-1">
          <NotificationBell variant="dark" />
          <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-slate-600">
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile — drawer */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-16 bg-white z-40 flex flex-col border-t border-slate-100">
          <nav className="flex-1 py-6 px-4 space-y-2">
            {menuItems.map((item) => (
              <Link key={item.label} href={item.href} onClick={() => setIsMobileMenuOpen(false)}>
                <div className={`flex items-center gap-3 px-4 py-4 rounded-xl transition-all font-medium ${
                  pathname === item.href ? 'bg-[#7C3AED]/10 text-[#7C3AED]' : 'text-slate-600'
                }`}>
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </div>
              </Link>
            ))}
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-4 rounded-xl text-red-600 hover:bg-red-50 transition-all font-medium text-left"
            >
              <LogOut className="w-5 h-5" />
              Cerrar Sesión
            </button>
          </nav>
        </div>
      )}

      {/* Main — no overflow constraint; document scrolls naturally */}
      <main className="flex-1 pt-16 lg:pt-0">
        {children}
      </main>
    </div>
  );
}
