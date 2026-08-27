import { Batch, Medicine } from '../types';

export interface BatchAllocation {
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantityAllocated: number;
  unitPrice: number;
  costPrice: number;
  isExpired: boolean;
  daysUntilExpiry: number;
}

export interface FefoAllocationResult {
  allocations: BatchAllocation[];
  totalAllocated: number;
  shortage: number;
  isFullySatisfied: boolean;
  hasExpiredBatches: boolean;
  weightedSellingPrice: number;
  weightedCostPrice: number;
}

/**
 * Calculates days between today and the given expiry date string (YYYY-MM-DD)
 */
export function getDaysUntilExpiry(expiryDateStr: string): number {
  if (!expiryDateStr) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryDateStr);
  expiry.setHours(0, 0, 0, 0);
  const diffTime = expiry.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export type ExpiryStatusCategory = 'expired' | 'expiring_30' | 'expiring_60' | 'expiring_90' | 'safe';

/**
 * Evaluates the expiry category of a date string
 */
export function getExpiryCategory(expiryDateStr: string): ExpiryStatusCategory {
  const days = getDaysUntilExpiry(expiryDateStr);
  if (days <= 0) return 'expired';
  if (days <= 30) return 'expiring_30';
  if (days <= 60) return 'expiring_60';
  if (days <= 90) return 'expiring_90';
  return 'safe';
}

/**
 * Performs FEFO (First Expiry, First Out) batch sorting and automatic allocation
 */
export function allocateFefoBatches(
  batches: Batch[],
  requestedQuantity: number,
  allowExpired: boolean = false
): FefoAllocationResult {
  // 1. Filter active batches with quantity > 0
  const availableBatches = batches.filter(b => b.status === 'active' && b.currentQuantity > 0);

  // 2. Sort by expiry date ascending (Earliest expiry first)
  const sortedBatches = [...availableBatches].sort((a, b) => {
    return new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime();
  });

  const allocations: BatchAllocation[] = [];
  let remainingNeeded = requestedQuantity;
  let hasExpired = false;

  for (const batch of sortedBatches) {
    if (remainingNeeded <= 0) break;

    const daysLeft = getDaysUntilExpiry(batch.expiryDate);
    const isExpired = daysLeft <= 0;

    if (isExpired) {
      hasExpired = true;
      if (!allowExpired) {
        // Skip expired batch under normal FEFO rules
        continue;
      }
    }

    const qtyToTake = Math.min(batch.currentQuantity, remainingNeeded);
    if (qtyToTake > 0) {
      allocations.push({
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDate,
        quantityAllocated: qtyToTake,
        unitPrice: batch.sellingPrice,
        costPrice: batch.purchasePrice,
        isExpired,
        daysUntilExpiry: daysLeft
      });
      remainingNeeded -= qtyToTake;
    }
  }

  const totalAllocated = requestedQuantity - remainingNeeded;
  const shortage = Math.max(0, remainingNeeded);

  let totalSellingAmount = 0;
  let totalCostAmount = 0;
  for (const alloc of allocations) {
    totalSellingAmount += alloc.quantityAllocated * alloc.unitPrice;
    totalCostAmount += alloc.quantityAllocated * alloc.costPrice;
  }

  const weightedSellingPrice = totalAllocated > 0 ? totalSellingAmount / totalAllocated : 0;
  const weightedCostPrice = totalAllocated > 0 ? totalCostAmount / totalAllocated : 0;

  return {
    allocations,
    totalAllocated,
    shortage,
    isFullySatisfied: shortage === 0,
    hasExpiredBatches: hasExpired,
    weightedSellingPrice,
    weightedCostPrice
  };
}

/**
 * Calculates aggregate stock statistics for a medicine across all its batches
 */
export function getMedicineStockStats(medicine: Medicine, batches: Batch[]) {
  const medicineBatches = batches.filter(b => b.medicineId === medicine.id && b.status === 'active');
  const totalStock = medicineBatches.reduce((acc, b) => acc + (b.currentQuantity || 0), 0);
  
  // Earliest valid expiry date
  const validBatches = medicineBatches
    .filter(b => b.currentQuantity > 0 && getDaysUntilExpiry(b.expiryDate) > 0)
    .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

  const earliestValidBatch = validBatches.length > 0 ? validBatches[0] : null;

  // Check expired stock count
  const expiredStock = medicineBatches
    .filter(b => b.currentQuantity > 0 && getDaysUntilExpiry(b.expiryDate) <= 0)
    .reduce((acc, b) => acc + b.currentQuantity, 0);

  const isLowStock = totalStock <= medicine.minStockLevel && totalStock > 0;
  const isOutOfStock = totalStock <= 0;

  return {
    totalStock,
    expiredStock,
    earliestValidBatch,
    isLowStock,
    isOutOfStock,
    activeBatchesCount: medicineBatches.length
  };
}
