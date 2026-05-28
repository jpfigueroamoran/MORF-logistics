"use server";

import { admin, db } from '@/lib/firebaseAdmin';
import { cookies } from 'next/headers';
import { notifyAdmins } from '@/app/actions/notifications';

// ── Catálogos SAT ────────────────────────────────────────────────────────────

export const ESTADOS_SAT: Record<string, string> = {
  AGU: 'Aguascalientes', BCN: 'Baja California', BCS: 'Baja California Sur',
  CAM: 'Campeche', CHP: 'Chiapas', CHH: 'Chihuahua', COA: 'Coahuila',
  COL: 'Colima', DIF: 'Ciudad de México', DUR: 'Durango', GUA: 'Guanajuato',
  GRO: 'Guerrero', HID: 'Hidalgo', JAL: 'Jalisco', MEX: 'Estado de México',
  MIC: 'Michoacán', MOR: 'Morelos', NAY: 'Nayarit', NLE: 'Nuevo León',
  OAX: 'Oaxaca', PUE: 'Puebla', QUE: 'Querétaro', ROO: 'Quintana Roo',
  SLP: 'San Luis Potosí', SIN: 'Sinaloa', SON: 'Sonora', TAB: 'Tabasco',
  TAM: 'Tamaulipas', TLA: 'Tlaxcala', VER: 'Veracruz', YUC: 'Yucatán', ZAC: 'Zacatecas',
};

export const PAISES_SAT: Record<string, string> = {
  MEX: 'México', USA: 'Estados Unidos', CHN: 'China', DEU: 'Alemania',
  JPN: 'Japón', KOR: 'Corea del Sur', BRA: 'Brasil', COL: 'Colombia',
  CHL: 'Chile', ARG: 'Argentina', ESP: 'España', ITA: 'Italia',
  FRA: 'Francia', GBR: 'Reino Unido', CAN: 'Canadá', NLD: 'Países Bajos',
  BEL: 'Bélgica', IND: 'India', VNM: 'Vietnam', TWN: 'Taiwán',
};

export const CLAVES_UNIDAD_SAT: { clave: string; descripcion: string }[] = [
  { clave: 'KGM', descripcion: 'Kilogramo' },
  { clave: 'TNE', descripcion: 'Tonelada métrica' },
  { clave: 'PCE', descripcion: 'Pieza' },
  { clave: 'H87', descripcion: 'Pieza (general)' },
  { clave: 'XBX', descripcion: 'Caja' },
  { clave: 'XCT', descripcion: 'Contenedor' },
  { clave: 'LTR', descripcion: 'Litro' },
  { clave: 'MTR', descripcion: 'Metro' },
  { clave: 'MTQ', descripcion: 'Metro cúbico' },
  { clave: 'XPK', descripcion: 'Paquete' },
  { clave: 'XPL', descripcion: 'Paleta' },
  { clave: 'SET', descripcion: 'Juego / Set' },
];

// ── Interfaces ───────────────────────────────────────────────────────────────

export interface UbicacionCP {
  razonSocial: string;
  rfc: string;
  cp: string;
  calle?: string;
  numExterior?: string;
  colonia?: string;
  municipio?: string;
  estado?: string;   // clave SAT ej. "VER"
  pais?: string;     // clave SAT ej. "MEX"
}

export interface CargaCP {
  descripcion: string;
  pesoBruto: number;
  valorDeclarado: number;
  cantidad?: number;
  claveUnidad?: string;          // clave SAT ej. "KGM"
  claveProdSAT?: string;         // clave catálogo SAT productos
  materialPeligroso?: boolean;
  cveMaterialPeligroso?: string;
  fraccionArancelaria?: string;  // 8 dígitos + 2 subpartida
  moneda?: string;               // MXN, USD, etc.
}

export interface CartaPorteData {
  origen: UbicacionCP;
  destino: UbicacionCP;
  carga: CargaCP;
  // Operación internacional
  transpInternac?: boolean;
  entradaSalidaMerc?: 'Entrada' | 'Salida';
  paisOrigenDestino?: string;    // clave SAT país
  // Documentos
  fechaVencimientoDiasLibres: string;
  facturaUrl?: string;
  facturaFileName?: string;
  maniobrasUrl?: string;
  maniobrasFileName?: string;
  // Cita terminal
  fechaHoraCita?: string;
  comprobanteCitaUrl?: string;
  comprobanteFileName?: string;
  // Metadatos
  _version?: number;
  _submittedAt?: string;
}

// ── Actions ──────────────────────────────────────────────────────────────────

export async function submitCartaPorteData(
  viajeId: string,
  data: CartaPorteData,
  isEdit = false
): Promise<{ success: boolean; error?: string }> {
  try {
    const cookieStore = await cookies();
    const uid = cookieStore.get('user_uid')?.value;
    if (!uid) return { success: false, error: 'No autenticado' };

    const viajeRef = db.collection('viajes').doc(viajeId);
    const viajeDoc = await viajeRef.get();
    if (!viajeDoc.exists) return { success: false, error: 'Viaje no encontrado' };

    const viajeData = viajeDoc.data()!;
    if (viajeData?.clienteId !== uid) return { success: false, error: 'No tienes permisos sobre este viaje' };

    const estatusActual = viajeData.estatus as string;
    const estatusBloqueados = ['Cargado', 'Camino a Recinto Fiscal', 'Liberado', 'Iniciando Ruta', 'Entregado', 'Cancelado'];

    if (isEdit && estatusBloqueados.includes(estatusActual)) {
      return { success: false, error: 'El viaje ya está en tránsito — no se puede editar la documentación.' };
    }

    // Determinar nuevo estatus solo si no es edición de un viaje ya avanzado
    const puedeAvanzarEstatus = !isEdit || ['En asignación de unidad', 'Documentación Recibida', 'Cita Registrada'].includes(estatusActual);
    const nuevoEstatus = puedeAvanzarEstatus
      ? (data.fechaHoraCita ? 'Cita Registrada' : 'Documentación Recibida')
      : estatusActual;

    const dataConMeta: CartaPorteData = {
      ...data,
      _version: (viajeData.datosCartaPorte?._version ?? 0) + 1,
      _submittedAt: new Date().toISOString(),
    };

    await viajeRef.update({
      datosCartaPorte: dataConMeta,
      estatus: nuevoEstatus,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const empresa = viajeData.empresa ?? uid;
    const accion = isEdit ? 'actualizó' : 'subió';
    await notifyAdmins({
      mensaje: `${empresa} ${accion} instrucciones de embarque para viaje ${viajeId}`,
      tipo: 'info',
      viajeId,
    });

    return { success: true };
  } catch (error: any) {
    console.error('❌ Error submitCartaPorteData:', error);
    return { success: false, error: error.message || 'Error al guardar las instrucciones' };
  }
}
