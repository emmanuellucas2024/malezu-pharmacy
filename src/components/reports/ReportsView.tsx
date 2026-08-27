import React, { useState, useMemo } from 'react';
import { 
  BarChart3, 
  Calendar, 
  Download, 
  Printer, 
  DollarSign, 
  TrendingUp, 
  Receipt, 
  Package, 
  AlertTriangle,
  FileSpreadsheet,
  Layers,
  ArrowDownRight
} from 'lucide-react';
import { PharmacyDatabase, UserRole } from '../../types';
import { formatTZS, formatDateOnly, formatDateTime, calculateFinancialSummary } from '../../utils/finance';
import { getDaysUntilExpiry } from '../../utils/fefo';
import { translations, Language } from '../../i18n/translations';
import { EmptyState } from '../common/EmptyState';

interface ReportsViewProps {
  db: PharmacyDatabase;
  currentLang: Language;
  userRole?: UserRole;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ db, currentLang, userRole }) => {
  const t = translations[currentLang];

  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState<string>(thirtyDaysAgo);
  const [endDate, setEndDate] = useState<string>(today);
  const [activeSubTab, setActiveSubTab] = useState<'sales_profit' | 'inventory_valuation' | 'cashier_shifts' | 'expired_losses'>('sales_profit');

  const sales = db.sales || [];
  const expenses = db.expenses || [];
  const batches = db.batches || [];
  const medicines = db.medicines || [];

  // Filtered sales and expenses by date range
  const filteredSales = useMemo(() => {
    return sales.filter(s => {
      if (s.isReturned) return false;
      const d = s.timestamp.slice(0, 10);
      return d >= startDate && d <= endDate;
    });
  }, [sales, startDate, endDate]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      const d = e.date;
      return d >= startDate && d <= endDate;
    });
  }, [expenses, startDate, endDate]);

  const financialSummary = useMemo(() => {
    return calculateFinancialSummary(filteredSales, filteredExpenses);
  }, [filteredSales, filteredExpenses]);

  // Inventory Valuation (Cost vs Retail)
  const inventoryValuation = useMemo(() => {
    let totalCostVal = 0;
    let totalRetailVal = 0;
    let totalUnits = 0;

    for (const b of batches) {
      if (b.status === 'active' && b.currentQuantity > 0) {
        totalCostVal += (b.currentQuantity * b.purchasePrice);
        totalRetailVal += (b.currentQuantity * b.sellingPrice);
        totalUnits += b.currentQuantity;
      }
    }

    const potentialGrossMargin = totalRetailVal - totalCostVal;

    return {
      totalCostVal,
      totalRetailVal,
      totalUnits,
      potentialGrossMargin
    };
  }, [batches]);

  // Expired Batches Loss Analysis
  const expiredLossAnalysis = useMemo(() => {
    const expired: Array<{ batch: typeof batches[0]; medicineName: string; lossValue: number; retailValue: number }> = [];
    let totalLoss = 0;

    for (const b of batches) {
      if (b.status === 'active' && b.currentQuantity > 0) {
        const days = getDaysUntilExpiry(b.expiryDate);
        if (days <= 0) {
          const med = medicines.find(m => m.id === b.medicineId);
          const loss = b.currentQuantity * b.purchasePrice;
          const retail = b.currentQuantity * b.sellingPrice;
          expired.push({
            batch: b,
            medicineName: med ? med.name : (b.medicineName || 'Medicine'),
            lossValue: loss,
            retailValue: retail
          });
          totalLoss += loss;
        }
      }
    }

    return { expired, totalLoss };
  }, [batches, medicines]);

  // Cashier Breakdown
  const cashierShiftSummary = useMemo(() => {
    const map: Record<string, { cashierName: string; txCount: number; totalSales: number; cash: number; mobile: number; credit: number }> = {};

    for (const s of filteredSales) {
      if (!map[s.cashierId]) {
        map[s.cashierId] = {
          cashierName: s.cashierName,
          txCount: 0,
          totalSales: 0,
          cash: 0,
          mobile: 0,
          credit: 0
        };
      }
      map[s.cashierId].txCount += 1;
      map[s.cashierId].totalSales += s.totalAmount;
      if (s.paymentMethod === 'cash') map[s.cashierId].cash += s.totalAmount;
      else if (s.paymentMethod === 'mobile_money') map[s.cashierId].mobile += s.totalAmount;
      else if (s.paymentMethod === 'credit') map[s.cashierId].credit += s.totalAmount;
    }

    return Object.values(map);
  }, [filteredSales]);

  const exportSalesCSV = () => {
    if (filteredSales.length === 0) {
      alert('No sales data in selected date range.');
      return;
    }

    const headers = ['Receipt Number', 'Date & Time', 'Cashier', 'Customer', 'Payment Method', 'Subtotal', 'Discount', 'Total Amount', 'Total Cost', 'Gross Profit'];
    const rows = filteredSales.map(s => [
      `"${s.receiptNumber}"`,
      `"${s.timestamp}"`,
      `"${s.cashierName}"`,
      `"${s.customerName || 'Walk-in'}"`,
      `"${s.paymentMethod}"`,
      s.subtotal,
      s.totalDiscount,
      s.totalAmount,
      s.totalCost,
      s.netProfit
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `malezu_pharmacy_sales_${startDate}_to_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-600" />
            Financial & Pharmacy Auditing Reports
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real performance accounting, inventory valuation, cashier shift reconciliations, and profit statements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
          <button
            onClick={exportSalesCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Date Range Selector */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-400" />
          <span className="font-semibold text-slate-700">Reporting Horizon:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => { setStartDate(today); setEndDate(today); }}
            className={`px-2.5 py-1 rounded text-2xs font-semibold ${startDate === today && endDate === today ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            Today
          </button>
          <button
            onClick={() => { setStartDate(new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString().slice(0, 10)); setEndDate(today); }}
            className="px-2.5 py-1 rounded text-2xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            Last 7 Days
          </button>
          <button
            onClick={() => { setStartDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)); setEndDate(today); }}
            className="px-2.5 py-1 rounded text-2xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            This Month
          </button>
          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="px-2 py-1 border border-slate-300 rounded text-xs"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="px-2 py-1 border border-slate-300 rounded text-xs"
            />
          </div>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex border-b border-slate-200 text-xs font-semibold">
        <button
          onClick={() => setActiveSubTab('sales_profit')}
          className={`px-4 py-2.5 border-b-2 transition ${
            activeSubTab === 'sales_profit'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          P&L / Sales & Profit Statement
        </button>
        <button
          onClick={() => setActiveSubTab('inventory_valuation')}
          className={`px-4 py-2.5 border-b-2 transition ${
            activeSubTab === 'inventory_valuation'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Inventory Stock Valuation
        </button>
        <button
          onClick={() => setActiveSubTab('cashier_shifts')}
          className={`px-4 py-2.5 border-b-2 transition ${
            activeSubTab === 'cashier_shifts'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Cashier Shift Reconciliation
        </button>
        <button
          onClick={() => setActiveSubTab('expired_losses')}
          className={`px-4 py-2.5 border-b-2 transition ${
            activeSubTab === 'expired_losses'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Expired Stock Loss Report
        </button>
      </div>

      {/* TAB 1: Sales & Profit P&L */}
      {activeSubTab === 'sales_profit' && (
        <div className="space-y-6">
          {/* KPI Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-2xs font-semibold text-slate-500 uppercase">Gross Revenue</span>
              <div className="mt-2 text-2xl font-bold text-slate-900">{formatTZS(financialSummary.totalRevenue)}</div>
              <div className="text-2xs text-slate-500 mt-1">{filteredSales.length} completed sales</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-2xs font-semibold text-slate-500 uppercase">Cost of Goods Sold (COGS)</span>
              <div className="mt-2 text-2xl font-bold text-slate-700">{formatTZS(financialSummary.totalCostOfGoods)}</div>
              <div className="text-2xs text-slate-500 mt-1">Batch acquisition cost</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-2xs font-semibold text-slate-500 uppercase">Gross Profit</span>
              <div className="mt-2 text-2xl font-bold text-blue-700">{formatTZS(financialSummary.grossProfit)}</div>
              <div className="text-2xs text-slate-500 mt-1">Margin: {financialSummary.profitMargin.toFixed(1)}%</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-2xs font-semibold text-slate-500 uppercase">Net Profit (After Expenses)</span>
              <div className={`mt-2 text-2xl font-bold ${financialSummary.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                {formatTZS(financialSummary.netProfit)}
              </div>
              <div className="text-2xs text-slate-500 mt-1">Expenses: {formatTZS(financialSummary.totalExpenses)}</div>
            </div>
          </div>

          {/* Detailed Sales Register */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 font-bold text-xs text-slate-800">
              Sales Ledger ({filteredSales.length} records from {startDate} to {endDate})
            </div>
            {filteredSales.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No sales transactions in selected period.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b">
                    <tr>
                      <th className="p-3">Receipt #</th>
                      <th className="p-3">Date / Time</th>
                      <th className="p-3">Cashier</th>
                      <th className="p-3">Method</th>
                      <th className="p-3 text-right">Revenue</th>
                      <th className="p-3 text-right">Cost</th>
                      <th className="p-3 text-right">Gross Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSales.map(s => (
                      <tr key={s.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3 font-semibold text-slate-900">{s.receiptNumber}</td>
                        <td className="p-3 text-slate-500">{formatDateTime(s.timestamp)}</td>
                        <td className="p-3 text-slate-700">{s.cashierName}</td>
                        <td className="p-3 capitalize">{s.paymentMethod.replace('_', ' ')}</td>
                        <td className="p-3 text-right font-bold text-slate-900">{formatTZS(s.totalAmount)}</td>
                        <td className="p-3 text-right text-slate-600">{formatTZS(s.totalCost)}</td>
                        <td className="p-3 text-right font-bold text-emerald-600">{formatTZS(s.netProfit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Inventory Valuation */}
      {activeSubTab === 'inventory_valuation' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-2xs font-semibold text-slate-500 uppercase">Stock Valuation at Cost</span>
              <div className="mt-2 text-2xl font-bold text-slate-900">{formatTZS(inventoryValuation.totalCostVal)}</div>
              <div className="text-2xs text-slate-500 mt-1">Capital currently invested in inventory</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-2xs font-semibold text-slate-500 uppercase">Stock Valuation at Retail</span>
              <div className="mt-2 text-2xl font-bold text-emerald-700">{formatTZS(inventoryValuation.totalRetailVal)}</div>
              <div className="text-2xs text-slate-500 mt-1">Expected retail revenue when sold</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-2xs font-semibold text-slate-500 uppercase">Total Inventory Units</span>
              <div className="mt-2 text-2xl font-bold text-slate-800">{inventoryValuation.totalUnits} Units</div>
              <div className="text-2xs text-slate-500 mt-1">Across all active batches</div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Cashier Shift Reconciliations */}
      {activeSubTab === 'cashier_shifts' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b font-bold text-xs text-slate-800">
            Cashier Shift Breakdown ({startDate} to {endDate})
          </div>
          {cashierShiftSummary.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No shift activity in this date range.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="p-3">Cashier Staff</th>
                    <th className="p-3 text-center">Transactions</th>
                    <th className="p-3 text-right">Cash Collected</th>
                    <th className="p-3 text-right">Mobile Money</th>
                    <th className="p-3 text-right">Credit Issued</th>
                    <th className="p-3 text-right font-bold">Total Sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cashierShiftSummary.map((c, idx) => (
                    <tr key={idx}>
                      <td className="p-3 font-bold text-slate-900">{c.cashierName}</td>
                      <td className="p-3 text-center font-semibold text-slate-700">{c.txCount}</td>
                      <td className="p-3 text-right text-emerald-700 font-semibold">{formatTZS(c.cash)}</td>
                      <td className="p-3 text-right text-blue-700 font-semibold">{formatTZS(c.mobile)}</td>
                      <td className="p-3 text-right text-rose-600 font-semibold">{formatTZS(c.credit)}</td>
                      <td className="p-3 text-right font-bold text-slate-900">{formatTZS(c.totalSales)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Expired Stock Losses */}
      {activeSubTab === 'expired_losses' && (
        <div className="space-y-4">
          <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-rose-900">Total Expired Inventory Loss Value:</div>
              <div className="text-2xl font-bold text-rose-700 mt-1">{formatTZS(expiredLossAnalysis.totalLoss)}</div>
            </div>
            <div className="text-2xs text-rose-800">
              {expiredLossAnalysis.expired.length} expired batch(es) holding zero salable value
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="p-3">Medicine</th>
                  <th className="p-3">Batch Number</th>
                  <th className="p-3">Expiry Date</th>
                  <th className="p-3 text-center">Unsold Units</th>
                  <th className="p-3 text-right">Acquisition Loss (Cost)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expiredLossAnalysis.expired.map((it, idx) => (
                  <tr key={idx}>
                    <td className="p-3 font-semibold text-slate-900">{it.medicineName}</td>
                    <td className="p-3 font-mono">{it.batch.batchNumber}</td>
                    <td className="p-3 text-rose-600 font-semibold">{it.batch.expiryDate}</td>
                    <td className="p-3 text-center font-bold">{it.batch.currentQuantity}</td>
                    <td className="p-3 text-right font-bold text-rose-700">{formatTZS(it.lossValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
