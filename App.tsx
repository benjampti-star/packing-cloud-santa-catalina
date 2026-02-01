
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { InventoryEntry, FruitType, RepalletLog, SourcePalletRef, InventoryData } from './types';
import InventoryTable from './components/InventoryTable';
import { CloudService } from './services/cloudService';

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => localStorage.getItem('packing_auth') === 'true');
  const [password, setPassword] = useState('');
  const [activeTab, setActiveTab] = useState<FruitType>('Pera');
  const [viewMode, setViewMode] = useState<'inventory' | 'repallet'>('inventory');
  
  // Estados de Sincronización
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);

  // Estados de Inventario
  const [peras, setPeras] = useState<InventoryEntry[]>([]);
  const [manzanasVerdes, setManzanasVerdes] = useState<InventoryEntry[]>([]);
  const [manzanasRojas, setManzanasRojas] = useState<InventoryEntry[]>([]);
  const [repalletLogs, setRepalletLogs] = useState<RepalletLog[]>([]);

  // Referencia para el input de archivo
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estados para edición de historial
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editLogValues, setEditLogValues] = useState<Partial<RepalletLog>>({});

  // Carga inicial desde la Nube
  const loadCloudData = useCallback(async () => {
    setIsLoading(true);
    const data = await CloudService.fetchData();
    if (data) {
      setPeras(data.peras || []);
      setManzanasVerdes(data.manzanasVerdes || []);
      setManzanasRojas(data.manzanasRojas || []);
      setRepalletLogs(data.repalletLogs || []);
      setLastSynced(new Date());
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadCloudData();
    }
  }, [isAuthenticated, loadCloudData]);

  // Función de Sincronización Automática (Auto-push)
  const syncToCloud = useCallback(async (overrides?: Partial<InventoryData>) => {
    setIsSyncing(true);
    const dataToPush: InventoryData = {
      peras: overrides?.peras ?? peras,
      manzanasVerdes: overrides?.manzanasVerdes ?? manzanasVerdes,
      manzanasRojas: overrides?.manzanasRojas ?? manzanasRojas,
      repalletLogs: overrides?.repalletLogs ?? repalletLogs
    };
    
    const success = await CloudService.pushData(dataToPush);
    if (success) {
      setLastSynced(new Date());
    }
    setIsSyncing(false);
  }, [peras, manzanasVerdes, manzanasRojas, repalletLogs]);

  // Funciones de Respaldo (Backup & Load JSON)
  const handleExportJSON = () => {
    const backupData: InventoryData = {
      peras,
      manzanasVerdes,
      manzanasRojas,
      repalletLogs
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `RESPALDO_SANTA_CATALINA_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!window.confirm("¿Desea cargar este respaldo? Se sobrescribirá la información actual de la nube con los datos del archivo.")) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        const data = JSON.parse(content) as InventoryData;
        
        // Validación básica
        if (data.peras && data.repalletLogs) {
          setPeras(data.peras);
          setManzanasVerdes(data.manzanasVerdes);
          setManzanasRojas(data.manzanasRojas);
          setRepalletLogs(data.repalletLogs);
          
          await syncToCloud({
            peras: data.peras,
            manzanasVerdes: data.manzanasVerdes,
            manzanasRojas: data.manzanasRojas,
            repalletLogs: data.repalletLogs
          });
          
          alert("Datos cargados y sincronizados con éxito.");
        } else {
          throw new Error("Formato de archivo no válido");
        }
      } catch (err) {
        alert("Error al leer el archivo. Asegúrese de que es un respaldo válido de Santa Catalina.");
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Formulario Nuevo Pallet
  const [formData, setFormData] = useState({ folio: '', calibre: '100', categoria: 'CHOICE AA', cajas: '' });

  // Estado Re-paletización
  const [selectedSources, setSelectedSources] = useState<InventoryEntry[]>([]);
  const [repalletForm, setRepalletForm] = useState({ 
    newFolio: '', 
    resultingCalibre: '100', 
    resultingCategory: 'CHOICE AA',
    extractAmounts: {} as Record<string, number> 
  });

  const calibres = ["Pre", "70", "80", "90", "100", "110", "120", "135", "150", "165", "180"];
  const categorias = [
    "CAT 1", "CAT 2", "EXF-AA", "EXF-AAA", 
    "CHOICE AA", "CHOICE AAA", "GRANNEL AA", "GRANNEL AAA"
  ];

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === 'Catalina2026') { 
      setIsAuthenticated(true); 
      localStorage.setItem('packing_auth', 'true'); 
    }
    else alert("Contraseña incorrecta");
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('packing_auth');
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.folio || !formData.cajas) return alert("Complete los campos");
    
    const entry: InventoryEntry = {
      id: crypto.randomUUID(),
      folio: formData.folio.toUpperCase().trim(),
      calibre: formData.calibre,
      categoria: formData.categoria,
      cajas: parseInt(formData.cajas, 10)
    };
    
    let updatedPeras = peras;
    let updatedVerdes = manzanasVerdes;
    let updatedRojas = manzanasRojas;

    if (activeTab === 'Pera') updatedPeras = [...peras, entry];
    else if (activeTab === 'Manzana Verde') updatedVerdes = [...manzanasVerdes, entry];
    else updatedRojas = [...manzanasRojas, entry];
    
    setPeras(updatedPeras);
    setManzanasVerdes(updatedVerdes);
    setManzanasRojas(updatedRojas);
    
    await syncToCloud({ peras: updatedPeras, manzanasVerdes: updatedVerdes, manzanasRojas: updatedRojas });
    setFormData({ ...formData, folio: '', cajas: '' });
  };

  const toggleSource = (entry: InventoryEntry) => {
    setSelectedSources(prev => {
      const exists = prev.find(s => s.id === entry.id);
      if (exists) return prev.filter(s => s.id !== entry.id);
      return [...prev, entry];
    });
  };

  const handleRepalletAction = async () => {
    if (!repalletForm.newFolio || selectedSources.length === 0) return alert("Falta información para la mezcla");
    
    let totalMezcla = 0;
    const sourcesRefs: SourcePalletRef[] = [];

    for (const source of selectedSources) {
      const amount = repalletForm.extractAmounts[source.id] || 0;
      if (amount <= 0) return alert(`Indique cantidad para folio ${source.folio}`);
      if (amount > source.cajas) return alert(`No hay cajas suficientes en ${source.folio}`);
      totalMezcla += amount;
      sourcesRefs.push({ id: source.id, folio: source.folio, cajasUtilizadas: amount });
    }

    const newEntry: InventoryEntry = {
      id: crypto.randomUUID(),
      folio: repalletForm.newFolio.toUpperCase(),
      calibre: repalletForm.resultingCalibre,
      categoria: repalletForm.resultingCategory,
      cajas: totalMezcla
    };

    const discountFn = (prev: InventoryEntry[]) => prev.map(e => {
      const ref = sourcesRefs.find(r => r.id === e.id);
      return ref ? { ...e, cajas: e.cajas - ref.cajasUtilizadas } : e;
    });

    let updatedPeras = peras;
    let updatedVerdes = manzanasVerdes;
    let updatedRojas = manzanasRojas;

    if (activeTab === 'Pera') updatedPeras = [...discountFn(peras), newEntry];
    else if (activeTab === 'Manzana Verde') updatedVerdes = [...discountFn(manzanasVerdes), newEntry];
    else updatedRojas = [...discountFn(manzanasRojas), newEntry];

    const log: RepalletLog = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      fruitType: activeTab,
      sources: sourcesRefs,
      newFolio: newEntry.folio,
      totalCajas: totalMezcla,
      resultingCalibre: newEntry.calibre,
      resultingCategory: newEntry.categoria
    };
    
    const updatedLogs = [log, ...repalletLogs];
    
    setPeras(updatedPeras);
    setManzanasVerdes(updatedVerdes);
    setManzanasRojas(updatedRojas);
    setRepalletLogs(updatedLogs);

    await syncToCloud({ 
      peras: updatedPeras, 
      manzanasVerdes: updatedVerdes, 
      manzanasRojas: updatedRojas, 
      repalletLogs: updatedLogs 
    });

    setSelectedSources([]);
    setRepalletForm({ newFolio: '', resultingCalibre: '100', resultingCategory: 'CHOICE AA', extractAmounts: {} });
    setViewMode('inventory');
    alert("Re-paletización sincronizada en la nube.");
  };

  const getEntriesForCurrentTab = () => {
    if (activeTab === 'Pera') return peras;
    if (activeTab === 'Manzana Verde') return manzanasVerdes;
    return manzanasRojas;
  };

  const handleDeleteLog = async (id: string) => {
    if (window.confirm("¿Seguro que desea eliminar este registro del historial?")) {
      const updatedLogs = repalletLogs.filter(l => l.id !== id);
      setRepalletLogs(updatedLogs);
      await syncToCloud({ repalletLogs: updatedLogs });
    }
  };

  const startEditLog = (log: RepalletLog) => {
    setEditingLogId(log.id);
    setEditLogValues(log);
  };

  const saveEditLog = async () => {
    if (editingLogId) {
      const updatedLogs = repalletLogs.map(l => l.id === editingLogId ? { ...l, ...editLogValues } : l);
      setRepalletLogs(updatedLogs);
      setEditingLogId(null);
      await syncToCloud({ repalletLogs: updatedLogs });
    }
  };

  const handleUpdateInventory = async (id: string, up: Partial<InventoryEntry>) => {
    let updatedPeras = peras;
    let updatedVerdes = manzanasVerdes;
    let updatedRojas = manzanasRojas;

    const mapper = (prev: InventoryEntry[]) => prev.map(x => x.id === id ? { ...x, ...up } : x);

    if (activeTab === 'Pera') updatedPeras = mapper(peras);
    else if (activeTab === 'Manzana Verde') updatedVerdes = mapper(manzanasVerdes);
    else updatedRojas = mapper(manzanasRojas);

    setPeras(updatedPeras);
    setManzanasVerdes(updatedVerdes);
    setManzanasRojas(updatedRojas);
    await syncToCloud({ peras: updatedPeras, manzanasVerdes: updatedVerdes, manzanasRojas: updatedRojas });
  };

  const handleDeleteInventory = async (id: string) => {
    if (!window.confirm("¿Seguro que desea eliminar este pallet del inventario?")) return;
    let updatedPeras = peras;
    let updatedVerdes = manzanasVerdes;
    let updatedRojas = manzanasRojas;

    const filter = (prev: InventoryEntry[]) => prev.filter(x => x.id !== id);

    if (activeTab === 'Pera') updatedPeras = filter(peras);
    else if (activeTab === 'Manzana Verde') updatedVerdes = filter(manzanasVerdes);
    else updatedRojas = filter(manzanasRojas);

    setPeras(updatedPeras);
    setManzanasVerdes(updatedVerdes);
    setManzanasRojas(updatedRojas);
    await syncToCloud({ peras: updatedPeras, manzanasVerdes: updatedVerdes, manzanasRojas: updatedRojas });
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-10 text-center">
          <div className="w-20 h-20 bg-emerald-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg rotate-3">
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
          </div>
          <h1 className="text-3xl font-black text-slate-800 mb-2 italic">Santa Catalina</h1>
          <p className="text-slate-400 text-xs font-bold uppercase mb-8 tracking-widest">Acceso a Inventario en la Nube</p>
          <form onSubmit={handleLogin} className="space-y-4">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full p-4 bg-slate-100 border-none rounded-2xl text-center font-bold text-lg outline-none focus:ring-4 focus:ring-emerald-200 transition-all" placeholder="Contraseña de Empresa" autoFocus />
            <button type="submit" className="w-full py-4 bg-slate-800 hover:bg-slate-900 text-white font-black rounded-2xl transition-all shadow-xl">INGRESAR A LA RED</button>
          </form>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-500 font-black uppercase text-xs tracking-widest">Cargando datos desde la nube...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-['Inter']">
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="bg-slate-900 text-emerald-400 px-3 py-1.5 rounded-lg font-black text-xs italic tracking-tighter">SC</div>
              <h1 className="text-xl font-black tracking-tight text-slate-800 uppercase">Packing <span className="text-emerald-500">Cloud</span></h1>
            </div>
            
            <div className="h-8 w-px bg-slate-200"></div>
            
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${isSyncing ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'}`}></div>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                {isSyncing ? 'Sincronizando...' : 'Conectado'} 
                {lastSynced && ` • ${lastSynced.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Backup Tools */}
            <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
               <button onClick={handleExportJSON} className="p-2 text-slate-600 hover:text-emerald-600 hover:bg-white rounded-lg transition-all" title="Descargar Respaldo JSON">
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
               </button>
               <button onClick={() => fileInputRef.current?.click()} className="p-2 text-slate-600 hover:text-blue-600 hover:bg-white rounded-lg transition-all" title="Cargar Respaldo JSON">
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
               </button>
               <input type="file" ref={fileInputRef} onChange={handleImportJSON} accept=".json" className="hidden" />
            </div>

            <div className="flex bg-slate-100 p-1.5 rounded-xl border border-slate-200">
              {(['Pera', 'Manzana Verde', 'Manzana Roja'] as FruitType[]).map(tab => (
                <button 
                  key={tab} 
                  onClick={() => {setActiveTab(tab); setSelectedSources([]);}} 
                  className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === tab ? 'bg-white text-emerald-600 shadow-md scale-105' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  {tab}s
                </button>
              ))}
            </div>
            
            <button 
              onClick={() => setViewMode(viewMode === 'inventory' ? 'repallet' : 'inventory')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2 border transition-all ${viewMode === 'repallet' ? 'bg-blue-600 border-blue-600 text-white shadow-lg' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
              {viewMode === 'inventory' ? 'Re-paletizar' : 'Inventario'}
            </button>
            
            <button onClick={handleLogout} className="text-slate-300 hover:text-rose-500 transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4" /></svg>
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 xl:col-span-3">
            {viewMode === 'inventory' ? (
              <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8 sticky top-28">
                <h2 className="text-xs font-black text-slate-400 uppercase tracking-[0.3em] mb-6 flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${activeTab === 'Pera' ? 'bg-emerald-500' : activeTab === 'Manzana Verde' ? 'bg-lime-500' : 'bg-rose-500'}`}></span>
                  Ingreso {activeTab}
                </h2>
                <form onSubmit={handleAddEntry} className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-2 ml-1">Folio</label>
                    <input type="text" value={formData.folio} onChange={e => setFormData({...formData, folio: e.target.value.toUpperCase()})} placeholder="F-0000" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold focus:bg-white outline-none transition-all uppercase" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase mb-2 ml-1">Calibre</label>
                      <select value={formData.calibre} onChange={e => setFormData({...formData, calibre: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold focus:bg-white outline-none transition-all">
                        {calibres.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase mb-2 ml-1">Cajas</label>
                      <input type="number" value={formData.cajas} onChange={e => setFormData({...formData, cajas: e.target.value})} placeholder="0" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-black text-xl text-emerald-600 focus:bg-white outline-none transition-all" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-2 ml-1">Categoría</label>
                    <select value={formData.categoria} onChange={e => setFormData({...formData, categoria: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold focus:bg-white outline-none transition-all">
                      {categorias.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                  </div>
                  <button type="submit" className={`w-full py-5 rounded-2xl font-black uppercase tracking-widest text-white shadow-lg active:scale-95 transition-all ${activeTab === 'Pera' ? 'bg-emerald-500 hover:bg-emerald-600' : activeTab === 'Manzana Verde' ? 'bg-lime-600 hover:bg-lime-700' : 'bg-rose-500 hover:bg-rose-600'}`}>Guardar Pallet</button>
                </form>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-xl border border-blue-200 p-8 sticky top-28">
                <h2 className="text-xs font-black text-blue-600 uppercase tracking-[0.3em] mb-6 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping"></span>
                  Mezcla Repaletización
                </h2>
                {selectedSources.length === 0 ? (
                  <div className="py-10 text-center bg-blue-50 rounded-xl border border-dashed border-blue-200">
                    <p className="text-xs text-blue-400 font-bold px-4">Marca folios en la tabla para mezclarlos</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
                      {selectedSources.map(s => (
                        <div key={s.id} className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                          <div className="flex justify-between items-center mb-2">
                            <span className="font-mono text-xs font-bold">{s.folio}</span>
                            <span className="text-[10px] text-slate-400 font-black italic">Stock: {s.cajas}</span>
                          </div>
                          <div className="relative">
                            <input 
                              type="number" 
                              placeholder="Cajas a usar" 
                              className="w-full p-2 pr-12 text-sm border border-slate-200 rounded bg-white font-bold outline-none focus:ring-2 focus:ring-blue-400" 
                              value={repalletForm.extractAmounts[s.id] || ''} 
                              max={s.cajas}
                              min={0}
                              onChange={e => {
                                let val = parseInt(e.target.value, 10);
                                if (isNaN(val)) val = 0;
                                if (val > s.cajas) val = s.cajas;
                                if (val < 0) val = 0;
                                setRepalletForm({
                                  ...repalletForm, 
                                  extractAmounts: { ...repalletForm.extractAmounts, [s.id]: val }
                                });
                              }} 
                            />
                            <div className="absolute right-3 top-2 text-[10px] font-black text-slate-300 uppercase">Max</div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="pt-4 border-t border-slate-100 space-y-4">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase mb-2">Nuevo Folio</label>
                        <input type="text" value={repalletForm.newFolio} onChange={e => setRepalletForm({...repalletForm, newFolio: e.target.value.toUpperCase()})} placeholder="MIX-000" className="w-full p-3 bg-blue-50 border border-blue-200 rounded-xl font-bold outline-none uppercase" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <select value={repalletForm.resultingCalibre} onChange={e => setRepalletForm({...repalletForm, resultingCalibre: e.target.value})} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold">
                          {calibres.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <select value={repalletForm.resultingCategory} onChange={e => setRepalletForm({...repalletForm, resultingCategory: e.target.value})} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold">
                          {categorias.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                        </select>
                      </div>
                      <button onClick={handleRepalletAction} className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black uppercase tracking-widest shadow-lg transition-all active:scale-95">Mezclar Ahora</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 xl:col-span-9 space-y-10">
            <InventoryTable 
              type={activeTab} 
              entries={getEntriesForCurrentTab()} 
              onDelete={handleDeleteInventory} 
              onUpdate={handleUpdateInventory}
              onSelectForRepallet={viewMode === 'repallet' ? toggleSource : undefined}
              selectedIds={selectedSources.map(s => s.id)}
            />

            {repalletLogs.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="bg-slate-800 p-5 text-white flex justify-between items-center">
                  <h3 className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                    <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                    Historial de Mezclas (Cloud Sync)
                  </h3>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-100 sticky top-0 z-10">
                      <tr className="text-[10px] font-black text-slate-500 uppercase tracking-tighter">
                        <th className="px-6 py-4">Fecha</th>
                        <th className="px-6 py-4">Folio Mezcla</th>
                        <th className="px-6 py-4">Orígenes</th>
                        <th className="px-6 py-4 text-right">Total</th>
                        <th className="px-6 py-4 text-center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 text-xs">
                      {repalletLogs.map(log => (
                        <tr key={log.id} className={`${editingLogId === log.id ? 'bg-amber-50' : 'hover:bg-slate-50'}`}>
                          <td className="px-6 py-4 text-slate-400 whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-mono font-black text-blue-600">{log.newFolio}</span>
                            <p className="text-[10px] text-slate-400 uppercase font-bold">{log.fruitType}</p>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap gap-1.5">
                              {log.sources.map((s, idx) => (
                                <div key={idx} className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-[9px] font-bold">
                                  {s.folio} ({s.cajasUtilizadas})
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className="font-black text-slate-900">{log.totalCajas} bxs</span>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <button onClick={() => handleDeleteLog(log.id)} className="text-rose-400 hover:text-rose-600">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            
            <div className="bg-slate-900 rounded-3xl p-8 text-white flex flex-col md:flex-row justify-between items-center gap-8 shadow-2xl">
              <div>
                <h3 className="text-2xl font-black italic tracking-tighter mb-1">Santa Catalina <span className="text-emerald-400">Packing</span></h3>
                <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Resumen General Sincronizado</p>
              </div>
              <div className="flex gap-10">
                <div className="text-center">
                  <p className="text-[10px] font-black text-slate-500 uppercase mb-1">Peras</p>
                  <p className="text-2xl font-black text-emerald-400">{peras.reduce((a,c) => a+c.cajas, 0)}</p>
                </div>
                <div className="w-px h-12 bg-slate-800"></div>
                <div className="text-center">
                  <p className="text-[10px] font-black text-slate-500 uppercase mb-1">M. Verde</p>
                  <p className="text-2xl font-black text-lime-400">{manzanasVerdes.reduce((a,c) => a+c.cajas, 0)}</p>
                </div>
                <div className="w-px h-12 bg-slate-800"></div>
                <div className="text-center">
                  <p className="text-[10px] font-black text-slate-500 uppercase mb-1">M. Roja</p>
                  <p className="text-2xl font-black text-rose-400">{manzanasRojas.reduce((a,c) => a+c.cajas, 0)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <footer className="py-10 text-center text-slate-300 text-[10px] font-black uppercase tracking-[0.5em]">
        &copy; 2026 Santa Catalina Exportaciones - Cloud & JSON Portability v2.1
      </footer>
    </div>
  );
};

export default App;
