import { initializeApp } from "firebase/app";
import { getFirestore, collection, addDoc } from "firebase/firestore";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyB3meY4bkaBS6htfz42HtrB2WoB2g_4FH8",
  authDomain: "morf-logistics.firebaseapp.com",
  projectId: "morf-logistics",
  storageBucket: "morf-logistics.firebasestorage.app",
  messagingSenderId: "737177138379",
  appId: "1:737177138379:web:cdb9d562d0b88515ae174e"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

async function seed() {
  try {
    console.log("Iniciando inyección de datos (Seed)...");
    
    // 1. Crear un usuario de prueba
    const email = "demo@morf.mx";
    const password = "MorfLogistics2026!";
    let userId;
    
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      userId = userCredential.user.uid;
      console.log(`✅ Usuario creado: ${email}`);
    } catch (error) {
      if (error.code === 'auth/email-already-in-use') {
        console.log(`⚠️ El usuario ${email} ya existe. Probablemente tengas que borrarlo primero si quieres reiniciar el seed, o usa otro correo.`);
        process.exit(1);
      } else {
        throw error;
      }
    }

    if (userId) {
      // 2. Insertar viaje 1 (Michoacán - Activa la alerta de bloqueo)
      await addDoc(collection(db, "viajes"), {
        clienteId: userId,
        origen: "Lázaro Cárdenas - APM Terminals",
        destino: "Querétaro, Qro.",
        estatus: "En Tránsito",
        cartaPorteUrl: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
        cuentaEspejoUrl: "https://maps.google.com",
        fechaEstimada: "Hoy, 14:00 hrs",
        contenedor: "MSKU 1234567 (40 HQ)"
      });
      
      // 3. Insertar viaje 2 (Manzanillo - Activa el estatus En Puerto)
      await addDoc(collection(db, "viajes"), {
        clienteId: userId,
        origen: "Manzanillo - Contecon",
        destino: "Monterrey, N.L.",
        estatus: "En Puerto",
        cartaPorteUrl: "",
        cuentaEspejoUrl: "",
        fechaEstimada: "Mañana, 09:00 hrs",
        contenedor: "TGHU 8910112 (20 DC)"
      });
      console.log("✅ Viajes de prueba inyectados en la colección 'viajes'.");
    }

    console.log("🎉 Setup completado con éxito.");
    process.exit(0);
  } catch (error) {
    console.error("❌ Error:", error);
    process.exit(1);
  }
}

seed();
