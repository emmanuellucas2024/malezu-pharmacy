import { Sale, Expense, Batch, Medicine, StockMovement } from '../types';

/**
 * Formats numbers into Tanzanian Shilling (TZS) currency
 * e.g., 25000 -> "TZS 25,000" or "25,000 TZS"
 */
export function formatTZS(amount: number | undefined | null, prefix: boolean = true): string {
  const value = amount || 0;
  const formatted = new Intl.NumberFormat('en-TZ', {
    maximumFractionDigits: 0,
    minimumFractionDigits: 0
  }).format(Math.round(value));

  return prefix ? `TZS ${formatted}` : formatted;
}

/**
 * Formats a standard ISO or date string to local East Africa Time (EAT) / Africa/Dar_es_Salaam
 */
export function formatDateTime(isoString: string | undefined | null): string {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Dar_es_Salaam',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
  } catch {
    return isoString;
  }
}

export function formatDateOnly(isoString: string | undefined | null): string {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Dar_es_Salaam',
      year: 'numeric',
      month: 'short',
      day: '2-digit'
    }).format(date);
  } catch {
    return isoString;
  }
}

/**
 * Generates unique formatted IDs for Receipts, Invoices, Batches, and SKUs
 */
export function generateReceiptNumber(seq: number): string {
  const year = new Date().getFullYear();
  const padSeq = String(seq).padStart(5, '0');
  return `MNP-REC-${year}-${padSeq}`;
}

export function generateInvoiceNumber(seq: number): string {
  const year = new Date().getFullYear();
  const padSeq = String(seq).padStart(5, '0');
  return `MNP-INV-${year}-${padSeq}`;
}

export function generateBatchId(): string {
  return 'btc_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
}

export function generateMedicineId(): string {
  return 'med_' + Math.random().toString(36).substring(2, 9);
}

export function generateUniqueId(prefix: string = 'id'): string {
  return `${prefix}_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
}

/**
 * Financial profit and loss calculation engine
 */
export interface FinancialSummary {
  totalRevenue: number;
  totalCostOfGoodsSold: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
  grossProfitMargin: number; // percentage (0-100)
  netProfitMargin: number; // percentage (0-100)
  totalSalesCount: number;
  totalUnitsSold: number;
}

export function calculateFinancialSummary(
  sales: Sale[],
  expenses: Expense[],
  startDate?: Date,
  endDate?: Date
): FinancialSummary {
  // Filter by date range if provided
  let filteredSales = sales;
  let filteredExpenses = expenses;

  if (startDate || endDate) {
    filteredSales = sales.filter(s => {
      const sDate = new Date(s.timestamp);
      if (startDate && sDate < startDate) return false;
      if (endDate && sDate > endDate) return false;
      return true;
    });

    filteredExpenses = expenses.filter(e => {
      const eDate = new Date(e.date);
      if (startDate && eDate < startDate) return false;
      if (endDate && eDate > endDate) return false;
      return true;
    });
  }

  let totalRevenue = 0;
  let totalCostOfGoodsSold = 0;
  let totalUnitsSold = 0;

  for (const sale of filteredSales) {
    if (sale.isReturned) continue; // skip fully returned sales
    totalRevenue += sale.totalAmount || 0;
    totalCostOfGoodsSold += sale.totalCost || 0;
    if (sale.items) {
      for (const item of sale.items) {
        totalUnitsSold += item.quantity || 0;
      }
    }
  }

  const grossProfit = totalRevenue - totalCostOfGoodsSold;
  const totalExpenses = filteredExpenses.reduce((acc, exp) => acc + (exp.amount || 0), 0);
  const netProfit = grossProfit - totalExpenses;

  const grossProfitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
  const netProfitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  return {
    totalRevenue,
    totalCostOfGoodsSold,
    grossProfit,
    totalExpenses,
    netProfit,
    grossProfitMargin,
    netProfitMargin,
    totalSalesCount: filteredSales.length,
    totalUnitsSold
  };
}

/**
 * Calculates current total inventory valuation
 */
export function calculateInventoryValuation(batches: Batch[]) {
  let totalCostValue = 0;
  let totalRetailValue = 0;
  let totalUnitsInStock = 0;

  for (const batch of batches) {
    if (batch.status === 'active' && batch.currentQuantity > 0) {
      totalCostValue += batch.currentQuantity * (batch.purchasePrice || 0);
      totalRetailValue += batch.currentQuantity * (batch.sellingPrice || 0);
      totalUnitsInStock += batch.currentQuantity;
    }
  }

  const potentialProfit = totalRetailValue - totalCostValue;

  return {
    totalCostValue,
    totalRetailValue,
    potentialProfit,
    totalUnitsInStock
  };
}
