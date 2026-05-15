export const TRIP_STATUSES = [
  'Pendiente de Aceptación',
  'Pendiente de Documentación',
  'Documentación Recibida',
  'Cita Asignada',
  'En asignación de unidad',
  'Cargando en Terminal',
  'En Tránsito',
  'Entregado',
  'Cancelado',
] as const;

export type TripStatus = typeof TRIP_STATUSES[number];

export const PRIMARY_CARRIER_ID = 'MORF-CARRIER-01';

export type UserRole = 'admin' | 'administrativo' | 'cliente';
