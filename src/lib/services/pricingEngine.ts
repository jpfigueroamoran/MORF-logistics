/**
 * Pricing Engine - Tabulador MORF Logistics
 * Motor de cálculo de precio basado en distancia real, configuración SCT y costos fijos.
 */

// ─────────────────────────────────────────────
// TABULADOR DE TARIFAS (MXN por kilómetro)
// ─────────────────────────────────────────────
const TARIFA_SENCILLO_MIN = 75;   // Tractocamión Sencillo - Piso
const TARIFA_SENCILLO_MAX = 85;   // Tractocamión Sencillo - Techo
const TARIFA_FULL_MIN = 108;      // Full / Doble Articulado - Piso
const TARIFA_FULL_MAX = 120;      // Full / Doble Articulado - Techo

// Costos Fijos Operativos
const COSTO_MANIOBRA_ADUANA = 2500; // MXN - Maniobra en recinto portuario
const SEGURO_CARGA_PCT = 0.003;     // 0.3% del valor declarado (si aplica)
const CASETAS_ESTIMADO_POR_KM = 1.8; // Estimación promedio de casetas en $/km

export type ConfiguracionSCT = 'sencillo' | 'full';

export interface CotizacionResult {
  configuracion: ConfiguracionSCT;
  distancia_km: number;
  tarifa_min_km: number;
  tarifa_max_km: number;
  flete_min: number;
  flete_max: number;
  casetas_estimado: number;
  maniobra_aduana: number;
  total_min: number;
  total_max: number;
  precio_display: string;      // Texto formateado para mostrar al cliente
  precio_promedio: number;      // Para inyectar a Notion
}

/**
 * Determina la configuración SCT basada en el peso declarado (Ton).
 * NOM-012-SCT-2-2017: > 22 Ton requiere Doble Articulado (Full).
 */
export function determinarConfiguracion(pesoTon: number): ConfiguracionSCT {
  return pesoTon > 22 ? 'full' : 'sencillo';
}

/**
 * Calcula el precio total del flete con todos los componentes desglosados.
 */
export function calcularCotizacion(
  distancia_km: number,
  configuracion: ConfiguracionSCT
): CotizacionResult {
  const tarifa_min = configuracion === 'sencillo' ? TARIFA_SENCILLO_MIN : TARIFA_FULL_MIN;
  const tarifa_max = configuracion === 'sencillo' ? TARIFA_SENCILLO_MAX : TARIFA_FULL_MAX;

  const flete_min = distancia_km * tarifa_min;
  const flete_max = distancia_km * tarifa_max;
  const casetas = Math.round(distancia_km * CASETAS_ESTIMADO_POR_KM);

  const total_min = flete_min + casetas + COSTO_MANIOBRA_ADUANA;
  const total_max = flete_max + casetas + COSTO_MANIOBRA_ADUANA;
  const precio_promedio = Math.round((total_min + total_max) / 2);

  const formatMXN = (n: number) => new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(n);

  return {
    configuracion,
    distancia_km,
    tarifa_min_km: tarifa_min,
    tarifa_max_km: tarifa_max,
    flete_min: Math.round(flete_min),
    flete_max: Math.round(flete_max),
    casetas_estimado: casetas,
    maniobra_aduana: COSTO_MANIOBRA_ADUANA,
    total_min: Math.round(total_min),
    total_max: Math.round(total_max),
    precio_display: `${formatMXN(total_min)} - ${formatMXN(total_max)} MXN`,
    precio_promedio
  };
}
