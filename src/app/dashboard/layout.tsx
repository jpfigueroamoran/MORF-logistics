"use client";

import React, { useState, useEffect } from 'react';
import { Truck, Clock, LayoutDashboard, LogOut, Menu, X, LifeBuoy } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userName, setUserName] = useState<string>('Cargando...');
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userDocRef = doc(db, 'usuarios', user.uid);
          const userDocSnap = await getDoc(userDocRef);
          if (userDocSnap.exists()) {
            const userData = userDocSnap.data();
            if (userData.role === 'admin') {
              router.push('/admin');
            } else if (userData.role === 'administrativo') {
              router.push('/monitor');
            } else {
              setUserName(userData.nombre || 'Cliente');
            }
          } else {
            setUserName('Cliente');
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
          setUserName('Cliente');
        }
      } else {
        router.push('/login');
      }
    });
    return () => unsubscribe();
  }, [router]);

  const handleLogout = async () => {
    await signOut(auth);
  };

  const menuItems = [
    { icon: LayoutDashboard, label: 'Mis Viajes', href: '/dashboard' },
    { icon: Clock, label: 'Histórico', href: '/dashboard/history' },
    { icon: LifeBuoy, label: 'Soporte', href: '/dashboard/support' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex font-inter text-slate-900">
      
      {/* Sidebar - Desktop */}
      <aside className="hidden lg:flex w-72 flex-col bg-white border-r border-slate-200">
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

        <div className="p-4 border-t border-slate-100">
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-500 hover:bg-red-50 hover:text-red-600 transition-all font-medium cursor-pointer">
            <LogOut className="w-5 h-5" />
            Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Mobile Header & Sidebar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 z-50 flex items-center justify-between px-4">
        <span className="font-montserrat font-extrabold text-xl">MORF</span>
        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-slate-600">
          {isMobileMenuOpen ? <X className="w-6 h-6"/> : <Menu className="w-6 h-6"/>}
        </button>
      </div>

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
            <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-4 rounded-xl text-red-600 hover:bg-red-50 transition-all font-medium text-left">
              <LogOut className="w-5 h-5" />
              Cerrar Sesión
            </button>
          </nav>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden pt-16 lg:pt-0">
        {/* Top Header */}
        <header className="bg-white px-8 py-6 border-b border-slate-200 shadow-sm z-10 hidden lg:block">
          <h1 className="font-montserrat font-bold text-2xl text-slate-900">
            Bienvenido, <span className="text-[#7C3AED] truncate inline-block max-w-[250px] align-bottom">{userName}</span> - Torre de Control MORF
          </h1>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-auto p-4 sm:p-8 bg-slate-50">
          {/* Mobile Welcome Title */}
          <h1 className="font-montserrat font-bold text-xl text-slate-900 mb-6 lg:hidden">
            Torre de Control MORF
          </h1>
          {children}
        </div>
      </main>
    </div>
  );
}
