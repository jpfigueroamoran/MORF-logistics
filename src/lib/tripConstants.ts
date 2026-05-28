export const TRIP_STATUSES = [
  'En asignación de unidad',
  'Documentación Recibida',
  'Cita Registrada',
  'En espera de carga',
  'Cargado',
  'Camino a Recinto Fiscal',
  'Liberado',
  'Iniciando Ruta',
  'Excepción de Entrega',
  'Entregado',
  'Cancelado',
] as const;

export type TripStatus = typeof TRIP_STATUSES[number];

export const PRIMARY_CARRIER_ID = 'MORF-CARRIER-01';

export type UserRole = 'admin' | 'administrativo' | 'cliente';

/** Statuses that trigger a client notification when the admin advances them */
export const HITO_STATUSES_NOTIFY_CLIENT: TripStatus[] = [
  'Documentación Recibida',
  'Cita Registrada',
  'En espera de carga',
  'Cargado',
  'Camino a Recinto Fiscal',
  'Liberado',
  'Iniciando Ruta',
  'Excepción de Entrega',
  'Entregado',
  'Cancelado',
];

/** Statuses that trigger an admin notification */
export const HITO_STATUSES_NOTIFY_ADMIN: TripStatus[] = [
  'Documentación Recibida',
  'Cita Registrada',
];

/** Sequence used for "Siguiente Paso" — excludes Cancelado */
export const ACTIVE_SEQUENCE = TRIP_STATUSES.filter(s => s !== 'Cancelado') as TripStatus[];

// ── Tipos de incidente estructurado ─────────────────────────────────────────
export const TIPOS_INCIDENTE = [
  'Aduana / Inspección',
  'Mecánico / Falla',
  'Clima / Carretera',
  'Tráfico / Retén',
  'Cliente / Destino',
  'Otro',
] as const;
export type TipoIncidente = typeof TIPOS_INCIDENTE[number];

// ── Estatus del ciclo de pago ────────────────────────────────────────────────
export const ESTATUSES_PAGO = [
  'Pendiente',
  'Parcial',
  'Pagado',
  'Disputado',
] as const;
export type EstatusPago = typeof ESTATUSES_PAGO[number];

// ── Tipo de operación aduanal ────────────────────────────────────────────────
export const TIPOS_OPERACION = [
  'Importación',
  'Exportación',
  'Tránsito',
  'Cabotaje',
] as const;
export type TipoOperacion = typeof TIPOS_OPERACION[number];

// ── Tipo de unidad ───────────────────────────────────────────────────────────
export const TIPOS_UNIDAD = [
  'Tracto',
  'Plataforma',
  'Cama Baja',
  'Contenedor',
  'Camión Caja',
] as const;
export type TipoUnidad = typeof TIPOS_UNIDAD[number];

// ── Documentos requeridos por tipo de operación aduanal ─────────────────────
export const DOCS_POR_TIPO_OPERACION: Record<string, string[]> = {
  'Importación': ['DODA / BL', 'Factura Comercial', 'Lista de Empaque', 'Pedimento', 'Carta Porte Timbrada'],
  'Exportación': ['Carta Porte Timbrada', 'COVE', 'Factura Comercial', 'Lista de Empaque'],
  'Tránsito':   ['DODA', 'BL Original', 'Pedimento de Tránsito', 'Carta Porte Timbrada'],
  'Cabotaje':   ['Carta Porte Timbrada', 'Guía de Transporte'],
};

// ── Motivos de no entrega ────────────────────────────────────────────────────
export const MOTIVOS_NO_ENTREGA = [
  'Destino cerrado / fuera de horario',
  'Rechazo por calidad',
  'Dirección incorrecta',
  'Falta de espacio en almacén',
  'Cliente no se presentó',
  'Incidente de seguridad',
  'Otro',
] as const;
export type MotivoNoEntrega = typeof MOTIVOS_NO_ENTREGA[number];
