import React, { useState, useMemo } from 'react';
import { ArrowLeftRight, Search, Filter, Calendar, User, Package } from 'lucide-react';
import { PharmacyDatabase } from '../../types';
import { formatDateTime } from '../../utils/finance';
import { translations, Language } from '../../i18n/translations';
import { EmptyState } from '../common/EmptyState';

interface StockMovementsViewProps {
  db: PharmacyDatabase;
  currentLang: Language;
}

export const StockMovementsView: React.FC<StockMovementsViewProps> = ({ db, currentLang }) => {
  const t = translations[currentLang];
  const [search, setSearch] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const movements = db.stockMovements || [];

  const filteredMovements = useMemo(() => {
    return movements.filter(m => {
      if (typeFilter !== 'all' && m.type !== typeFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase().trim();
      return (
        m.medicineName.toLowerCase().includes(q) ||
        m.batchNumber.toLowerCase().includes(q) ||
        m.reason.toLowerCase().includes(q) ||
        (m.relatedReferenceId && m.relatedReferenceId.toLowerCase().includes(q)) ||
        m.userName.toLowerCase().includes(q)
      );
    });
  }, [movements, search, typeFilter]);

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-emerald-600" />
            Stock Movements & Audit Trail
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Complete traceability for every unit entering or leaving Malezu Nkwavi Pharmacy.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search movements by medicine, batch, receipt #, user, or reason..."
            className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
          >
            <option value="all">All Movement Types</option>
            <option value="sale">Sales (Outflow)</option>
            <option value="purchase">Stock In / Purchases (Inflow)</option>
            <option value="sale_return">Sales Returns (Inflow)</option>
            <option value="purchase_return">Purchase Returns (Outflow)</option>
            <option value="manual_adjustment">Manual Audits / Adjustments</option>
          </select>
        </div>
      </div>

      {/* Movements Table */}
      {filteredMovements.length === 0 ? (
        <EmptyState
          title="No stock movements logged yet"
          description="Stock movements are automatically recorded whenever items are sold, received from suppliers, or adjusted."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Medicine & Batch</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-center">Previous</th>
                  <th className="px-4 py-3 text-center">Change</th>
                  <th className="px-4 py-3 text-center">New Total</th>
                  <th className="px-4 py-3">Reason / Ref #</th>
                  <th className="px-4 py-3">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMovements.map(mov => {
                  const isPositive = mov.quantityChanged > 0;
                  return (
                    <tr key={mov.id} className="hover:bg-slate-50/60 transition">
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-2xs">
                        {formatDateTime(mov.timestamp)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{mov.medicineName}</div>
                        <div className="text-2xs font-mono text-slate-500">Batch #{mov.batchNumber}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-2xs font-semibold uppercase ${
                          mov.type === 'sale'
                            ? 'bg-blue-100 text-blue-800'
                            : mov.type === 'purchase'
                            ? 'bg-emerald-100 text-emerald-800'
                            : mov.type === 'sale_return'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {mov.type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-slate-600">{mov.previousQuantity}</td>
                      <td className="px-4 py-3 text-center font-bold">
                        <span className={isPositive ? 'text-emerald-600' : 'text-rose-600'}>
                          {isPositive ? `+${mov.quantityChanged}` : mov.quantityChanged}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-slate-900">{mov.newQuantity}</td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>{mov.reason}</div>
                        {mov.relatedReferenceId && (
                          <div className="text-3xs text-slate-400 font-mono">Ref: {mov.relatedReferenceId}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-2xs font-medium">
                        {mov.userName}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
