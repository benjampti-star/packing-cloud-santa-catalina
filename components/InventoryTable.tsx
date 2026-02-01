
import React, { useState } from 'react';
import { InventoryEntry, FruitType } from '../types';

interface InventoryTableProps {
  type: FruitType;
  entries: InventoryEntry[];
  onDelete: (id: string) => void;
  onUpdate: (id: string, updated: Partial<InventoryEntry>) => void;
  onSelectForRepallet?: (entry: InventoryEntry) => void;
  selectedIds?: string[];
}

const InventoryTable: React.FC<InventoryTableProps> = ({ 
  type, entries, onDelete, onUpdate, onSelectForRepallet, selectedIds = [] 
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<InventoryEntry>>({});

  const startEdit = (entry: InventoryEntry) => {
    setEditingId(entry.id);
    setEditValues(entry);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValues({});
  };

  const saveEdit = () => {
    if (editingId) {
      onUpdate(editingId, editValues);
      setEditingId(null);
    }
  };

  const totalCajas = entries.reduce((sum, entry) => sum + entry.cajas, 0);

  const calibres = ["Pre", "70", "80", "90", "100", "110", "120", "135", "150", "165", "180"];
  const categorias = [
    "CAT 1", "CAT 2", "EXF-AA", "EXF-AAA", 
    "CHOICE AA", "CHOICE AAA", "GRANNEL AA", "GRANNEL AAA"
  ];

  const getAccentColor = () => {
    if (type === 'Pera') return 'emerald';
    if (type === 'Manzana Verde') return 'lime';
    return 'rose';
  };

  const accentColor = getAccentColor();

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden border border-slate-200">
      <div className={`${type === 'Pera' ? 'bg-emerald-600' : type === 'Manzana Verde' ? 'bg-lime-600' : 'bg-rose-600'} p-4 text-white flex justify-between items-center`}>
        <h3 className="text-lg font-bold flex items-center gap-2 text-white">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
          Planilla de {type}s
        </h3>
        <span className="bg-white/20 px-4 py-1 rounded-full text-sm font-bold border border-white/30 text-white">
          Total: {totalCajas} Cajas
        </span>
      </div>
      
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-black tracking-widest">
              {onSelectForRepallet && <th className="px-6 py-4 w-10">Mezcla</th>}
              <th className="px-6 py-4">Folio</th>
              <th className="px-6 py-4">Calibre</th>
              <th className="px-6 py-4">Categoría</th>
              <th className="px-6 py-4 text-right">Cajas</th>
              <th className="px-6 py-4 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={onSelectForRepallet ? 6 : 5} className="px-6 py-12 text-center text-slate-400 italic font-medium">
                  Sin registros.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.id} className={`${editingId === entry.id ? 'bg-amber-50' : 'hover:bg-slate-50'} ${selectedIds.includes(entry.id) ? 'bg-blue-50' : ''} transition-colors`}>
                  {onSelectForRepallet && (
                    <td className="px-6 py-4">
                      <input 
                        type="checkbox" 
                        checked={selectedIds.includes(entry.id)}
                        onChange={() => onSelectForRepallet(entry)}
                        disabled={entry.cajas <= 0}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                      />
                    </td>
                  )}
                  <td className="px-6 py-4 font-mono text-sm font-bold text-slate-700">
                    {editingId === entry.id ? (
                      <input 
                        className="w-full p-1 border border-amber-300 rounded uppercase"
                        value={editValues.folio || ''}
                        onChange={e => setEditValues({...editValues, folio: e.target.value.toUpperCase()})}
                      />
                    ) : entry.folio}
                  </td>
                  <td className="px-6 py-4">
                    {editingId === entry.id ? (
                      <select 
                        className="w-full p-1 border border-amber-300 rounded text-sm"
                        value={editValues.calibre || ''}
                        onChange={e => setEditValues({...editValues, calibre: e.target.value})}
                      >
                        {calibres.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    ) : (
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-xs font-bold text-slate-600 border border-slate-200">{entry.calibre}</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {editingId === entry.id ? (
                      <select 
                        className="w-full p-1 border border-amber-300 rounded text-sm"
                        value={editValues.categoria || ''}
                        onChange={e => setEditValues({...editValues, categoria: e.target.value})}
                      >
                        {categorias.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                      </select>
                    ) : (
                      <span className="text-xs font-bold text-slate-600">{entry.categoria}</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right font-black text-slate-900">
                    {editingId === entry.id ? (
                      <input 
                        type="number"
                        className="w-20 p-1 border border-amber-300 rounded text-right"
                        value={editValues.cajas || 0}
                        onChange={e => setEditValues({...editValues, cajas: parseInt(e.target.value, 10)})}
                      />
                    ) : (
                      <span className={entry.cajas === 0 ? 'text-slate-300' : ''}>{entry.cajas}</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="flex items-center justify-center gap-3">
                      {editingId === entry.id ? (
                        <>
                          <button onClick={saveEdit} className="text-emerald-600">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
                          </button>
                          <button onClick={cancelEdit} className="text-slate-400">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                          </button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => startEdit(entry)} className="text-blue-500 hover:text-blue-700">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                          </button>
                          <button onClick={() => onDelete(entry.id)} className="text-rose-400 hover:text-rose-600">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default InventoryTable;
