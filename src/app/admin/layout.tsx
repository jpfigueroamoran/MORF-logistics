"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.push('/login');
        return;
      }

      try {
        // Buscamos el perfil del usuario en la colección 'clientes' (o 'usuarios')
        const userDocRef = doc(db, 'clientes', user.uid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
          const userData = userDocSnap.data();
          // Solo dejamos pasar si el campo 'rol' es admin o monitorista
          if (userData.rol === 'admin' || userData.rol === 'monitorista') {
            setIsAuthorized(true);
          } else {
            // Si es un cliente normal, lo mandamos a su propia Torre de Control
            router.push('/dashboard');
          }
        } else {
          // Si no existe el documento, asumimos que es cliente por defecto
          router.push('/dashboard');
        }
      } catch (error) {
        console.error("Error verificando permisos:", error);
        router.push('/dashboard');
      }
    });

    return () => unsubscribe();
  }, [router]);

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 font-inter text-slate-500">
        <div className="animate-pulse">Verificando credenciales de seguridad...</div>
      </div>
    );
  }

  return <>{children}</>;
}
