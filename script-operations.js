const fs = require('fs');
let c = fs.readFileSync('src/app/actions/operations.ts', 'utf8');

// Update Viaje interface
c = c.replace(
  /export interface Viaje \{/,
  `export interface Viaje {
  tarifaCotizada?: number;
  costoTransporte?: number;
  comisionMorf?: number;
  estatusConciliacion?: string;
  fechaCierreFinanciero?: string | null;`
);

// Update serializeViaje - since we want to protect the data
c = c.replace(
  /fechaSalidaReal: toISO\(data\.fechaSalidaReal\),/,
  `fechaSalidaReal: toISO(data.fechaSalidaReal),
    tarifaCotizada: data.tarifaCotizada,
    costoTransporte: data.costoTransporte,
    comisionMorf: data.comisionMorf,
    estatusConciliacion: data.estatusConciliacion,
    fechaCierreFinanciero: toISO(data.fechaCierreFinanciero),`
);

// We need to filter in getViajesActivos and other places if role is NOT admin
c = c.replace(
  /const viajes: Viaje\[\] = \[\];[\s\S]*?return \{ success: true, data: viajes \};/,
  `const viajes: Viaje[] = [];
    snapshot.forEach(doc => {
      const v = serializeViaje(doc.id, doc.data());
      if (role !== 'admin') {
        delete v.tarifaCotizada;
        delete v.costoTransporte;
        delete v.comisionMorf;
      }
      viajes.push(v);
    });

    return { success: true, data: viajes };`
);

// Same for getAllViajesOperaciones
c = c.replace(
  /const viajes: Viaje\[\] = \[\];\s*snapshot\.forEach\(doc => \{\s*viajes\.push\(serializeViaje\(doc\.id, doc\.data\(\)\)\);\s*\}\);/,
  `const viajes: Viaje[] = [];
    snapshot.forEach(doc => {
      const v = serializeViaje(doc.id, doc.data());
      if (role !== 'admin') {
        delete v.tarifaCotizada;
        delete v.costoTransporte;
        delete v.comisionMorf;
      }
      viajes.push(v);
    });`
);

// updateViajeStatus to seal commission
c = c.replace(
  /if \(dias > 0\) \{\s*update\.ahorroGenerado = dias \* 3500;\s*\} else \{\s*update\.ahorroGenerado = 0;\s*\}/,
  `if (dias > 0) {
            update.ahorroGenerado = dias * 3500;
          } else {
            update.ahorroGenerado = 0;
          }
        }
        
        const tarifa = data?.tarifaCotizada || 0;
        const costo = data?.costoTransporte || 0;
        update.comisionMorf = tarifa - costo;
        update.fechaCierreFinanciero = admin.firestore.FieldValue.serverTimestamp();
        update.estatusConciliacion = 'pendiente';`
);

// append new actions at the end
c += `

// ═══════════════════════════════════════════
// CONCILIACIÓN DE COMISIONES
// ═══════════════════════════════════════════

export async function getViajesParaConciliacion(): Promise<{ success: boolean; data?: Viaje[]; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  try {
    const snap = await db.collection('viajes')
      .where('estatus', '==', 'Entregado')
      .where('estatusConciliacion', '==', 'pendiente')
      .get();
      
    const viajes: Viaje[] = [];
    snap.forEach(doc => viajes.push(serializeViaje(doc.id, doc.data())));
    
    return { success: true, data: viajes };
  } catch (error: any) {
    console.error('❌ Error getViajesParaConciliacion:', error);
    return { success: false, error: error.message };
  }
}

export async function marcarComisionesSolicitadas(viajesIds: string[]): Promise<{ success: boolean; error?: string }> {
  const cookieStore = await cookies();
  const role = cookieStore.get('user_role')?.value as UserRole | undefined;
  if (role !== 'admin') return { success: false, error: 'No autorizado' };

  if (!viajesIds || viajesIds.length === 0) return { success: true };

  try {
    const batch = db.batch();
    viajesIds.forEach(id => {
      const ref = db.collection('viajes').doc(id);
      batch.update(ref, {
        estatusConciliacion: 'solicitada',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    });
    await batch.commit();
    return { success: true };
  } catch (error: any) {
    console.error('❌ Error marcarComisionesSolicitadas:', error);
    return { success: false, error: error.message };
  }
}
`;

fs.writeFileSync('src/app/actions/operations.ts', c);
console.log('updated operations.ts');
