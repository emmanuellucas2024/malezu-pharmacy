import React, { useMemo } from 'react';
import { 
  TrendingUp, 
  DollarSign, 
  Receipt, 
  Pill, 
  AlertTriangle, 
  Clock, 
  CheckCircle, 
  CreditCard, 
  ArrowUpRight, 
  ArrowDownRight,
  Package,
  Layers,
  Calendar,
  Sparkles,
  ChevronRight,
  ShoppingCart
} from 'lucide-react';
import { PharmacyDatabase, UserRole } from '../../types';
import { formatTZS, formatDateOnly, formatDateTime, calculateFinancialSummary } from '../../utils/finance';
import { getDaysUntilExpiry, getExpiryCategory } from '../../utils/fefo';
import { translations, Language } from '../../i18n/translations';
import { EmptyState } from '../common/EmptyState';

interface DashboardViewProps {
  db: PharmacyDatabase;
  currentLang: Language;
  onNavigate: (tab: any) => void;
  userRole?: UserRole;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  currentLang,
  onNavigate,
  userRole
}) => {
  const t = translations[currentLang];

  // Calculate Today's figures
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const todaySales = useMemo(() => {
    return (db.sales || []).filter(s => s.timestamp && s.timestamp.startsWith(todayStr) && !s.isReturned);
  }, [db.sales, todayStr]);

  const todayExpenses = useMemo(() => {
    return (db.expenses || []).filter(e => e.date && e.date.startsWith(todayStr));
  }, [db.expenses, todayStr]);

  const todayRevenue = useMemo(() => {
    return todaySales.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
  }, [todaySales]);

  const todayCost = useMemo(() => {
    return todaySales.reduce((sum, s) => sum + (s.totalCost || 0), 0);
  }, [todaySales]);

  const todayGrossProfit = todayRevenue - todayCost;
  const todayExpensesTotal = useMemo(() => {
    return todayExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  }, [todayExpenses]);

  const todayNetProfit = todayGrossProfit - todayExpensesTotal;

  // Breakdown by payment method today
  const todayCash = useMemo(() => {
    return todaySales.filter(s => s.paymentMethod === 'cash').reduce((sum, s) => sum + s.totalAmount, 0);
  }, [todaySales]);

  const todayMobileMoney = useMemo(() => {
    return todaySales.filter(s => s.paymentMethod === 'mobile_money').reduce((sum, s) => sum + s.totalAmount, 0);
  }, [todaySales]);

  const todayCredit = useMemo(() => {
    return todaySales.filter(s => s.paymentMethod === 'credit').reduce((sum, s) => sum + s.totalAmount, 0);
  }, [todaySales]);

  // Inventory & Batch analytics
  const medicines = db.medicines || [];
  const batches = db.batches || [];

  const { lowStockMedicines, outOfStockMedicines, expiringBatches, expiredBatches } = useMemo(() => {
    const lowStock: Array<{ medicine: typeof medicines[0]; currentStock: number }> = [];
    const outOfStock: Array<{ medicine: typeof medicines[0] }> = [];
    const expiring: Array<{ batch: typeof batches[0]; medicineName: string; daysLeft: number }> = [];
    const expired: Array<{ batch: typeof batches[0]; medicineName: string; daysLeft: number }> = [];

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    for (const med of medicines) {
      if (med.status === 'archived') continue;
      const medBatches = batches.filter(b => b.medicineId === med.id && b.status === 'active');
      const totalStock = medBatches.reduce((sum, b) => sum + (b.currentQuantity || 0), 0);

      if (totalStock <= 0) {
        outOfStock.push({ medicine: med });
      } else if (totalStock <= (med.minStockLevel || 10)) {
        lowStock.push({ medicine: med, currentStock: totalStock });
      }
    }

    for (const b of batches) {
      if (b.status === 'active' && b.currentQuantity > 0 && b.expiryDate) {
        const days = getDaysUntilExpiry(b.expiryDate);
        const med = medicines.find(m => m.id === b.medicineId);
        const medName = med ? med.name : (b.medicineName || 'Medicine');

        if (days <= 0) {
          expired.push({ batch: b, medicineName: medName, daysLeft: days });
        } else if (days <= (db.settings?.expiryWarningDays || 90)) {
          expiring.push({ batch: b, medicineName: medName, daysLeft: days });
        }
      }
    }

    // Sort expiring by earliest
    expiring.sort((a, b) => a.daysLeft - b.daysLeft);
    expired.sort((a, b) => a.daysLeft - b.daysLeft);

    return {
      lowStockMedicines: lowStock,
      outOfStockMedicines: outOfStock,
      expiringBatches: expiring,
      expiredBatches: expired
    };
  }, [medicines, batches, db.settings?.expiryWarningDays]);

  // Recent 5 sales
  const recentSales = useMemo(() => {
    return [...(db.sales || [])]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 5);
  }, [db.sales]);

  // Best Selling Medicines aggregate
  const bestSelling = useMemo(() => {
    const map: Record<string, { name: string; unitsSold: number; revenue: number }> = {};
    for (const sale of (db.sales || [])) {
      if (sale.isReturned) continue;
      for (const item of (sale.items || [])) {
        if (!map[item.medicineId]) {
          map[item.medicineId] = { name: item.medicineName, unitsSold: 0, revenue: 0 };
        }
        map[item.medicineId].unitsSold += item.quantity;
        map[item.medicineId].revenue += item.total;
      }
    }
    return Object.values(map).sort((a, b) => b.unitsSold - a.unitsSold).slice(0, 5);
  }, [db.sales]);

  const isEmptySystem = medicines.length === 0 && (db.sales || []).length === 0;

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {db.settings?.name || 'Malezu Nkwavi Pharmacy'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {t.appTagline} &bull; {db.settings?.location || 'Tanzania'} &bull; Currency: <span className="font-semibold text-slate-700">TZS</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Open POS Counter (F2)</span>
          </button>
          {userRole === 'admin' && (
            <button
              onClick={() => onNavigate('purchases')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
            >
              <Package className="w-4 h-4" />
              <span>Stock In / Receive</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Sales */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t.todaySales}</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatTZS(todayRevenue)}
          </div>
          <div className="mt-2 text-2xs text-slate-500 flex items-center gap-2">
            <span>{todaySales.length} {t.todayTransactions}</span>
            <span>&bull;</span>
            <span className="text-emerald-600 font-medium">Cash: {formatTZS(todayCash)}</span>
          </div>
        </div>

        {/* Today's Gross Profit */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t.todayProfit}</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-blue-700">
            {formatTZS(todayGrossProfit)}
          </div>
          <div className="mt-2 text-2xs text-slate-500">
            Margin: {todayRevenue > 0 ? ((todayGrossProfit / todayRevenue) * 100).toFixed(1) : '0'}%
          </div>
        </div>

        {/* Today's Expenses */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t.todayExpenses}</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatTZS(todayExpensesTotal)}
          </div>
          <div className="mt-2 text-2xs text-slate-500">
            {todayExpenses.length} expense items recorded
          </div>
        </div>

        {/* Net Profit */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t.netProfit}</span>
            <div className={`p-2 rounded-lg ${todayNetProfit >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className={`mt-3 text-2xl font-bold ${todayNetProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
            {formatTZS(todayNetProfit)}
          </div>
          <div className="mt-2 text-2xs text-slate-500">
            (Gross Profit − Expenses)
          </div>
        </div>
      </div>

      {/* Stock Health Alerts Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          onClick={() => onNavigate('medicines')}
          className="bg-white p-4 rounded-xl border border-slate-200 hover:border-slate-300 text-left transition flex items-center justify-between"
        >
          <div>
            <div className="text-2xs text-slate-500 font-semibold uppercase">{t.totalMedicines}</div>
            <div className="text-xl font-bold text-slate-800 mt-1">{medicines.length}</div>
          </div>
          <Pill className="w-5 h-5 text-slate-400" />
        </button>

        <button
          onClick={() => onNavigate('inventory')}
          className={`p-4 rounded-xl border text-left transition flex items-center justify-between ${
            lowStockMedicines.length > 0
              ? 'bg-amber-50/70 border-amber-300 text-amber-900'
              : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          <div>
            <div className="text-2xs font-semibold uppercase">{t.lowStockAlert}</div>
            <div className="text-xl font-bold mt-1">{lowStockMedicines.length}</div>
          </div>
          <AlertTriangle className={`w-5 h-5 ${lowStockMedicines.length > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
        </button>

        <button
          onClick={() => onNavigate('batches')}
          className={`p-4 rounded-xl border text-left transition flex items-center justify-between ${
            expiringBatches.length > 0
              ? 'bg-amber-50/70 border-amber-300 text-amber-900'
              : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          <div>
            <div className="text-2xs font-semibold uppercase">{t.expiringSoonAlert}</div>
            <div className="text-xl font-bold mt-1">{expiringBatches.length}</div>
          </div>
          <Clock className={`w-5 h-5 ${expiringBatches.length > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
        </button>

        <button
          onClick={() => onNavigate('batches')}
          className={`p-4 rounded-xl border text-left transition flex items-center justify-between ${
            expiredBatches.length > 0
              ? 'bg-rose-50/70 border-rose-300 text-rose-900'
              : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          <div>
            <div className="text-2xs font-semibold uppercase">{t.expiredAlert}</div>
            <div className="text-xl font-bold mt-1">{expiredBatches.length}</div>
          </div>
          <AlertTriangle className={`w-5 h-5 ${expiredBatches.length > 0 ? 'text-rose-600' : 'text-slate-400'}`} />
        </button>
      </div>

      {/* Main Content Sections */}
      {isEmptySystem ? (
        <EmptyState
          title={t.noDataYet}
          description={t.noDataDescription}
          actionText={userRole === 'admin' ? "+ Register First Medicine" : undefined}
          onAction={() => onNavigate('medicines')}
          icon={<Pill className="w-10 h-10 text-emerald-600" />}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Cols: Recent Transactions & Low Stock Alerts */}
          <div className="lg:col-span-2 space-y-6">
            {/* Recent Sales Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">Recent Pharmacy Sales</h3>
                <button
                  onClick={() => onNavigate('reports')}
                  className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
                >
                  {t.viewAll} <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {recentSales.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No sales recorded today yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                      <tr>
                        <th className="px-4 py-2.5">Receipt #</th>
                        <th className="px-4 py-2.5">Time</th>
                        <th className="px-4 py-2.5">Items</th>
                        <th className="px-4 py-2.5">Method</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                        <th className="px-4 py-2.5 text-right">Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentSales.map(sale => (
                        <tr key={sale.id} className="hover:bg-slate-50/60 transition">
                          <td className="px-4 py-3 font-semibold text-slate-800">{sale.receiptNumber}</td>
                          <td className="px-4 py-3 text-slate-500">{formatDateTime(sale.timestamp)}</td>
                          <td className="px-4 py-3 text-slate-600">
                            {sale.items.length} item{sale.items.length > 1 ? 's' : ''}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-2xs font-medium bg-slate-100 text-slate-700 capitalize">
                              {sale.paymentMethod === 'mobile_money' ? (sale.mobileProvider || 'Mobile') : sale.paymentMethod}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-slate-900">
                            {formatTZS(sale.totalAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-emerald-600">
                            {formatTZS(sale.netProfit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Low Stock & Expiring Quick Watch */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Low Stock List */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    Low Stock Attention
                  </h4>
                  <span className="text-2xs font-bold px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full">
                    {lowStockMedicines.length}
                  </span>
                </div>
                {lowStockMedicines.length === 0 ? (
                  <div className="text-2xs text-slate-400 py-4 text-center">All stock levels within safe threshold.</div>
                ) : (
                  <div className="space-y-2">
                    {lowStockMedicines.slice(0, 4).map(({ medicine, currentStock }) => (
                      <div key={medicine.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 border border-slate-100">
                        <div>
                          <div className="font-semibold text-slate-800">{medicine.name}</div>
                          <div className="text-2xs text-slate-400">{medicine.strength} &bull; Min: {medicine.minStockLevel}</div>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-amber-600">{currentStock}</span>
                          <span className="text-2xs text-slate-400"> {medicine.unit}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Expiring Soon List */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-rose-500" />
                    Expiry Alert (&lt; 90 Days)
                  </h4>
                  <span className="text-2xs font-bold px-2 py-0.5 bg-rose-100 text-rose-800 rounded-full">
                    {expiringBatches.length}
                  </span>
                </div>
                {expiringBatches.length === 0 ? (
                  <div className="text-2xs text-slate-400 py-4 text-center">No batches expiring within warning horizon.</div>
                ) : (
                  <div className="space-y-2">
                    {expiringBatches.slice(0, 4).map(({ batch, medicineName, daysLeft }) => (
                      <div key={batch.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 border border-slate-100">
                        <div>
                          <div className="font-semibold text-slate-800">{medicineName}</div>
                          <div className="text-2xs text-slate-400">Batch #{batch.batchNumber} &bull; {batch.currentQuantity} units</div>
                        </div>
                        <div className="text-right">
                          <span className={`font-bold px-1.5 py-0.5 rounded text-2xs ${
                            daysLeft <= 30 ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {daysLeft}d left
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Col: Best Selling & Financial Breakdown */}
          <div className="space-y-6">
            {/* Best Selling Medicines */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-800 mb-3">Top Selling Medicines</h3>
              {bestSelling.length === 0 ? (
                <div className="text-xs text-slate-400 py-6 text-center">
                  Sales ranking will populate as medicines are sold.
                </div>
              ) : (
                <div className="space-y-3">
                  {bestSelling.map((med, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs pb-2 border-b border-slate-100 last:border-0 last:pb-0">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center text-2xs">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-800">{med.name}</div>
                          <div className="text-2xs text-slate-400">{med.unitsSold} units sold</div>
                        </div>
                      </div>
                      <div className="font-bold text-slate-900">
                        {formatTZS(med.revenue)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Summary Card */}
            <div className="bg-slate-900 text-white p-5 rounded-xl border border-slate-800 shadow-md">
              <h3 className="text-sm font-bold mb-3 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                FEFO & Inventory Rule
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                Malezu Nkwavi Pharmacy automatically prioritizes batches with the earliest expiry date during checkout. Expired medicines are blocked from sale.
              </p>
              <div className="text-2xs text-slate-400 space-y-1">
                <div>&bull; Operating Mode: <span className="text-emerald-400 font-semibold">Offline-First Direct</span></div>
                <div>&bull; Currency: <span className="text-white font-semibold">Tanzanian Shilling (TZS)</span></div>
                <div>&bull; Timezone: <span className="text-white font-semibold">Africa/Dar_es_Salaam (EAT)</span></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
