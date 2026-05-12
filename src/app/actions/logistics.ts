"use server";

// Simulamos una base de datos o conexión con API de terceros (SCT, Google Maps, etc.)

export async function calculateRouteViability(data: {
  origin: string;
  containerType: string;
  weight: number;
  destination: string;
}) {
  // Simulamos un delay de red/cálculo
  await new Promise((resolve) => setTimeout(resolve, 1500));

  // Lógica de negocio en el backend
  let equipment = "Tractocamión Sencillo (Caja Seca)";
  let hasWeightRestriction = false;

  if (data.weight > 22) {
    equipment = "Tractocamión Full (Doble Articulado)";
    hasWeightRestriction = true;
  }

  // Estimación de tiempo basada en origen y destino (lógica básica de ejemplo)
  let time = "8 - 12 hrs";
  const destLower = data.destination.toLowerCase();
  
  if (destLower.includes('monterrey') || destLower.includes('nuevo leon')) {
    time = data.origin === 'Manzanillo' ? "18 - 24 hrs" : "16 - 20 hrs";
  } else if (destLower.includes('cdmx') || destLower.includes('mexico')) {
    time = data.origin === 'Manzanillo' ? "12 - 16 hrs" : "10 - 14 hrs";
  } else if (data.origin === 'Manzanillo') {
    time = "10 - 14 hrs";
  }

  return {
    success: true,
    data: {
      equipment,
      hasWeightRestriction,
      estimatedTime: `Tiempo en ruta estimado: ${time}`,
      quoteId: `QT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
    }
  };
}

export async function submitLeadCapture(data: {
  email: string;
  quoteId?: string;
  logisticsDetails: any;
}) {
  // Simulamos el guardado en un CRM (HubSpot, Salesforce) o Base de Datos
  await new Promise((resolve) => setTimeout(resolve, 1000));
  
  console.log("✅ [NUEVO LEAD CAPTURADO] Guardado en BD:");
  console.log("- Email:", data.email);
  console.log("- ID Cotización:", data.quoteId);
  console.log("- Detalles:", data.logisticsDetails);

  return {
    success: true,
    message: "Cotización enviada y lead guardado correctamente."
  };
}
