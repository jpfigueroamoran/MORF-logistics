/**
 * Route Service - OpenRouteService API Integration
 * Calcula distancias reales por carretera entre puntos logísticos de México.
 * Costo: $0 (2,000 peticiones/día en plan gratuito)
 */

// Coordenadas de los principales nodos logísticos operados por MORF
const COORDENADAS_NODOS: Record<string, [number, number]> = {
  // Puertos de Origen [longitud, latitud] (formato ORS)
  'lázaro cárdenas':   [-102.1832, 17.9569],
  'lazaro cardenas':   [-102.1832, 17.9569],
  'apm terminals':     [-102.1832, 17.9569],
  'hutchison ports lct': [-102.1832, 17.9569],
  'manzanillo':        [-104.3188, 19.0537],
  'contecon':          [-104.3188, 19.0537],
  'ssa mexico':        [-104.3188, 19.0537],
  
  // Ciudades Destino (principales destinos industriales)
  'querétaro':         [-100.3899, 20.5888],
  'queretaro':         [-100.3899, 20.5888],
  'cdmx':              [-99.1332, 19.4326],
  'ciudad de méxico':  [-99.1332, 19.4326],
  'ciudad de mexico':  [-99.1332, 19.4326],
  'méxico':            [-99.1332, 19.4326],
  'mexico':            [-99.1332, 19.4326],
  'guadalajara':       [-103.3496, 20.6597],
  'monterrey':         [-100.3161, 25.6866],
  'nuevo león':        [-100.3161, 25.6866],
  'nuevo leon':        [-100.3161, 25.6866],
  'león':              [-101.6821, 21.1250],
  'leon':              [-101.6821, 21.1250],
  'guanajuato':        [-101.2574, 21.0190],
  'san luis potosí':   [-100.9855, 22.1565],
  'san luis potosi':   [-100.9855, 22.1565],
  'aguascalientes':    [-102.2916, 21.8853],
  'puebla':            [-98.2063, 19.0414],
  'toluca':            [-99.6557, 19.2826],
  'morelia':           [-101.1950, 19.7060],
  'celaya':            [-100.8157, 20.5237],
  'irapuato':          [-101.3393, 20.6822],
  'salamanca':         [-101.1960, 20.5740],
  'silao':             [-101.4267, 20.9467],
  'bajío':             [-101.4267, 20.9467],
  'bajio':             [-101.4267, 20.9467],
  'tlaxcala':          [-98.2375, 19.3182],
  'veracruz':          [-96.1342, 19.1738],
  'tampico':           [-97.8611, 22.2331],
  'saltillo':          [-100.9995, 25.4232],
  'chihuahua':         [-106.0889, 28.6353],
  'tijuana':           [-117.0382, 32.5149],
  'juárez':            [-106.4245, 31.6904],
  'juarez':            [-106.4245, 31.6904],
};

export interface RouteResult {
  distancia_km: number;
  duracion_horas: number;
  origen_coords: [number, number];
  destino_coords: [number, number];
  source: 'api' | 'estimacion';
}

/**
 * Resuelve las coordenadas de un lugar a partir de su nombre.
 * Busca primero en el diccionario local, luego intenta coincidencia parcial.
 */
function resolveCoordinates(lugar: string): [number, number] | null {
  const normalized = lugar.toLowerCase().trim();

  // Búsqueda exacta
  if (COORDENADAS_NODOS[normalized]) {
    return COORDENADAS_NODOS[normalized];
  }

  // Búsqueda parcial: "Lázaro Cárdenas - APM Terminals" matchea "lázaro cárdenas"
  for (const [key, coords] of Object.entries(COORDENADAS_NODOS)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return coords;
    }
  }

  return null;
}

/**
 * Calcula la distancia real por carretera usando OpenRouteService API.
 * Si la API falla o las coordenadas no se encuentran, usa una estimación lineal × 1.4
 */
export async function calculateRouteDistance(
  origenStr: string,
  destinoStr: string
): Promise<RouteResult> {
  const origenCoords = resolveCoordinates(origenStr);
  const destinoCoords = resolveCoordinates(destinoStr);

  if (!origenCoords || !destinoCoords) {
    console.warn(`⚠️ Coordenadas no encontradas para: "${origenStr}" o "${destinoStr}". Usando estimación.`);
    // Estimación con distancia Haversine × factor carretero 1.4
    const estimacion = estimateDistanceFallback(origenStr, destinoStr);
    return {
      distancia_km: estimacion,
      duracion_horas: Math.round((estimacion / 70) * 10) / 10, // Velocidad media 70 km/h
      origen_coords: origenCoords || [0, 0],
      destino_coords: destinoCoords || [0, 0],
      source: 'estimacion'
    };
  }

  const apiKey = process.env.ORS_API_KEY;

  if (!apiKey) {
    console.warn('⚠️ ORS_API_KEY no configurada. Usando estimación de distancia lineal.');
    const lineal = haversineDistance(origenCoords, destinoCoords);
    const carretera = Math.round(lineal * 1.4); // Factor carretero México
    return {
      distancia_km: carretera,
      duracion_horas: Math.round((carretera / 70) * 10) / 10,
      origen_coords: origenCoords,
      destino_coords: destinoCoords,
      source: 'estimacion'
    };
  }

  try {
    const url = `https://api.openrouteservice.org/v2/directions/driving-hgv?api_key=${apiKey}&start=${origenCoords[0]},${origenCoords[1]}&end=${destinoCoords[0]},${destinoCoords[1]}`;

    const response = await fetch(url, {
      headers: { 'Accept': 'application/json' }
    });

    if (!response.ok) {
      throw new Error(`ORS API Error: ${response.status}`);
    }

    const data = await response.json();
    const segment = data.features?.[0]?.properties?.segments?.[0];

    if (!segment) throw new Error('No route segments found');

    return {
      distancia_km: Math.round(segment.distance / 1000), // metros → km
      duracion_horas: Math.round((segment.duration / 3600) * 10) / 10, // seg → hrs
      origen_coords: origenCoords,
      destino_coords: destinoCoords,
      source: 'api'
    };
  } catch (error) {
    console.error('❌ Error en OpenRouteService:', error);
    const lineal = haversineDistance(origenCoords, destinoCoords);
    const carretera = Math.round(lineal * 1.4);
    return {
      distancia_km: carretera,
      duracion_horas: Math.round((carretera / 70) * 10) / 10,
      origen_coords: origenCoords,
      destino_coords: destinoCoords,
      source: 'estimacion'
    };
  }
}

/**
 * Distancia Haversine entre dos coordenadas [lon, lat]
 */
function haversineDistance(coord1: [number, number], coord2: [number, number]): number {
  const R = 6371; // Radio de la Tierra en km
  const dLat = toRad(coord2[1] - coord1[1]);
  const dLon = toRad(coord2[0] - coord1[0]);
  const lat1 = toRad(coord1[1]);
  const lat2 = toRad(coord2[1]);

  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

/**
 * Fallback cuando no hay coordenadas en el diccionario.
 * Tabla de distancias conocidas de rutas comunes en km.
 */
function estimateDistanceFallback(origen: string, destino: string): number {
  const RUTAS_CONOCIDAS: Record<string, number> = {
    'lazaro-cdmx': 650,
    'lazaro-queretaro': 520,
    'lazaro-guadalajara': 550,
    'lazaro-monterrey': 1100,
    'lazaro-leon': 560,
    'lazaro-puebla': 700,
    'lazaro-toluca': 550,
    'lazaro-bajio': 530,
    'manzanillo-cdmx': 780,
    'manzanillo-queretaro': 620,
    'manzanillo-guadalajara': 310,
    'manzanillo-monterrey': 1050,
    'manzanillo-leon': 460,
    'manzanillo-puebla': 850,
    'manzanillo-bajio': 430,
  };

  const o = origen.toLowerCase().includes('manzanillo') ? 'manzanillo' : 'lazaro';
  const d = destino.toLowerCase().replace(/[áéíóú]/g, match => {
    const map: Record<string, string> = { 'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u' };
    return map[match] || match;
  });

  for (const [key, km] of Object.entries(RUTAS_CONOCIDAS)) {
    if (key.startsWith(o) && d.includes(key.split('-')[1])) {
      return km;
    }
  }

  // Default: Si no tenemos la ruta, estimamos 600 km promedio
  return 600;
}
