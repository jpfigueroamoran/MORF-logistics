export const TRIP_STATUSES = [
  'En asignación de unidad',
  'Documentación Recibida',
  'Cita Registrada',
  'En espera de carga',
  'Cargado',
  'Camino a Recinto Fiscal',
  'Liberado',
  'Iniciando Ruta',
  'Entregado',
  'Cancelado',
] as const;

export type TripStatus = typeof TRIP_STATUSES[number];

export const PRIMARY_CARRIER_ID = 'MORF-CARRIER-01';

export type UserRole = 'admin' | 'administrativo' | 'cliente';

/** Statuses that trigger a client notification when the admin advances them */
export const HITO_STATUSES_NOTIFY_CLIENT: TripStatus[] = [
  'Cargado',
  'Liberado',
  'Iniciando Ruta',
  'Entregado',
];

/** Statuses that trigger an admin notification */
export const HITO_STATUSES_NOTIFY_ADMIN: TripStatus[] = [
  'Documentación Recibida',
  'Cita Registrada',
];

/** Sequence used for "Siguiente Paso" — excludes Cancelado */
export const ACTIVE_SEQUENCE = TRIP_STATUSES.filter(s => s !== 'Cancelado') as TripStatus[];
