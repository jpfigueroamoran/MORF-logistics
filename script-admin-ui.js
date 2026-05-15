const fs = require('fs');
let c = fs.readFileSync('src/app/admin/page.tsx', 'utf8');

c = c.replace(
  /import \{ CheckCircle2, UserPlus, Users, Search, Copy, Loader2,[\s\S]*?\} from 'lucide-react';/,
  `import {
  CheckCircle2, UserPlus, Users, Search, Copy, Loader2,
  ArrowRight, LayoutDashboard, Truck, Briefcase, Send, MapPin, X, Eye, EyeOff, DollarSign
} from 'lucide-react';`
);

c = c.replace(
  /import \{ provisionNewClient \} from '@\/app\/actions\/onboarding';\nimport \{ sendExpedienteToCarrier, getAllViajesOperaciones, getUsuarios, createClienteDirecto, getLeadsFromFirestore, getConversionStats, type Viaje, type Usuario, type LeadProspecto, type ConversionStats \} from '@\/app\/actions\/operations';/,
  `import { provisionNewClient } from '@/app/actions/onboarding';
import { sendExpedienteToCarrier, getAllViajesOperaciones, getUsuarios, createClienteDirecto, getLeadsFromFirestore, getConversionStats, getViajesParaConciliacion, marcarComisionesSolicitadas, type Viaje, type Usuario, type LeadProspecto, type ConversionStats } from '@/app/actions/operations';`
);

c = c.replace(
  /const \[activeTab, setActiveTab\] = useState<'pipeline' \| 'viajes' \| 'clientes'>\('pipeline'\);/,
  `const [activeTab, setActiveTab] = useState<'pipeline' | 'viajes' | 'clientes' | 'conciliacion'>('pipeline');
  const [comisiones, setComisiones] = useState<Viaje[]>([]);
  const [isLoadingComisiones, setIsLoadingComisiones] = useState(false);
  const [selectedComisiones, setSelectedComisiones] = useState<Set<string>>(new Set());
  const [isSolicitando, setIsSolicitando] = useState(false);`
);

c = c.replace(
  /if \(activeTab === 'clientes' && clientes\.length === 0\) \{[\s\S]*?\}\n  \}, \[activeTab\]\);/,
  `if (activeTab === 'clientes' && clientes.length === 0) {
      setIsLoadingClientes(true);
      getUsuarios().then(result => {
        if (result.success && result.data) setClientes(result.data);
        setIsLoadingClientes(false);
      });
    }
    if (activeTab === 'conciliacion' && comisiones.length === 0) {
      setIsLoadingComisiones(true);
      getViajesParaConciliacion().then(result => {
        if (result.success && result.data) setComisiones(result.data);
        setIsLoadingComisiones(false);
      });
    }
  }, [activeTab]);`
);

c = c.replace(
  /const handleConvertirLead = async/,
  `const handleSolicitarComisiones = async () => {
    if (selectedComisiones.size === 0) return;
    setIsSolicitando(true);
    const result = await marcarComisionesSolicitadas(Array.from(selectedComisiones));
    if (result.success) {
      showNotification('Comisiones marcadas como solicitadas.', 'success');
      setComisiones(prev => prev.filter(v => !selectedComisiones.has(v.id)));
      setSelectedComisiones(new Set());
    } else {
      showNotification(result.error || 'Error al solicitar.', 'error');
    }
    setIsSolicitando(false);
  };
  
  const toggleComision = (id: string) => {
    const newSet = new Set(selectedComisiones);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedComisiones(newSet);
  };
  
  const toggleAllComisiones = () => {
    if (selectedComisiones.size === comisiones.length) {
      setSelectedComisiones(new Set());
    } else {
      setSelectedComisiones(new Set(comisiones.map(v => v.id)));
    }
  };

  const handleConvertirLead = async`
);

c = c.replace(
  /\{ key: 'clientes', icon: Users,     label: 'Directorio' \},/,
  `{ key: 'clientes', icon: Users,     label: 'Directorio' },
              { key: 'conciliacion', icon: DollarSign, label: 'Conciliación' },`
);

const newTabCode = `
        {/* TAB 4: CONCILIACIÓN */}
        {activeTab === 'conciliacion' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-8">
              <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-4">
                <h2 className="font-montserrat font-bold text-xl text-slate-800 flex items-center gap-2">
                  <DollarSign className="w-6 h-6 text-[#7C3AED]" /> Conciliación de Comisiones
                </h2>
                {selectedComisiones.size > 0 && (
                  <button
                    onClick={handleSolicitarComisiones}
                    disabled={isSolicitando}
                    className="bg-[#7C3AED] hover:bg-[#6D28D9] disabled:bg-slate-300 text-white font-semibold py-2 px-4 rounded-xl transition-all shadow-md flex items-center gap-2 text-sm"
                  >
                    {isSolicitando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Marcar Solicitada ({selectedComisiones.size})
                  </button>
                )}
              </div>

              {isLoadingComisiones ? (
                <div className="animate-pulse space-y-3 py-4">
                  {[1, 2, 3].map(i => <div key={i} className="h-10 bg-slate-50 rounded-lg" />)}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                        <th className="pb-3 w-10">
                          <input type="checkbox" checked={selectedComisiones.size === comisiones.length && comisiones.length > 0} onChange={toggleAllComisiones} className="rounded border-slate-300 text-[#7C3AED] focus:ring-[#7C3AED]" />
                        </th>
                        <th className="pb-3 font-semibold">ID Viaje</th>
                        <th className="pb-3 font-semibold">Cliente</th>
                        <th className="pb-3 font-semibold">Fecha Cierre</th>
                        <th className="pb-3 font-semibold text-right">Tarifa ($)</th>
                        <th className="pb-3 font-semibold text-right">Costo ($)</th>
                        <th className="pb-3 font-semibold text-right text-[#7C3AED]">Comisión</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comisiones.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">No hay comisiones pendientes de conciliar.</td>
                        </tr>
                      ) : (
                        comisiones.map(v => (
                          <tr key={v.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors">
                            <td className="py-4">
                              <input type="checkbox" checked={selectedComisiones.has(v.id)} onChange={() => toggleComision(v.id)} className="rounded border-slate-300 text-[#7C3AED] focus:ring-[#7C3AED]" />
                            </td>
                            <td className="py-4 font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 rounded w-max">{v.id}</td>
                            <td className="py-4 font-bold text-slate-800">{v.empresa || v.clienteId}</td>
                            <td className="py-4 text-slate-600 text-sm">{v.fechaCierreFinanciero ? new Date(v.fechaCierreFinanciero).toLocaleDateString() : '—'}</td>
                            <td className="py-4 text-right font-medium text-slate-600">{(v.tarifaCotizada || 0).toLocaleString('es-MX')}</td>
                            <td className="py-4 text-right font-medium text-slate-600">{(v.costoTransporte || 0).toLocaleString('es-MX')}</td>
                            <td className="py-4 text-right font-bold text-[#7C3AED]">{(v.comisionMorf || 0).toLocaleString('es-MX')}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}`;

c = c.replace(
  /<\/div>\n    <\/div>\n  \);\n\}/,
  newTabCode
);

fs.writeFileSync('src/app/admin/page.tsx', c);
console.log('updated page.tsx');
