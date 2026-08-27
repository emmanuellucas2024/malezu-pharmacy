export type UserRole = 'admin' | 'pharmacist' | 'cashier';

export type PaymentMethod = 'cash' | 'mobile_money' | 'bank_card' | 'credit';

export type MobileMoneyProvider = 'M-Pesa' | 'Tigo Pesa' | 'Airtel Money' | 'HaloPesa';

export type ExpenseCategory = 
  | 'Rent' 
  | 'Electricity' 
  | 'Salaries' 
  | 'Transport' 
  | 'Internet' 
  | 'Supplies' 
  | 'Maintenance' 
  | 'Taxes & Licenses'
  | 'Other'
  | 'utilities'
  | 'rent'
  | 'salaries'
  | 'supplies'
  | 'transport'
  | 'maintenance'
  | 'licensing_taxes'
  | 'other';

export type StockMovementType = 
  | 'purchase' 
  | 'sale' 
  | 'sale_return' 
  | 'purchase_return' 
  | 'manual_adjustment' 
  | 'damage_expired';

export type ActionType = 
  | 'LOGIN' 
  | 'LOGOUT' 
  | 'MEDICINE_CREATE' 
  | 'MEDICINE_UPDATE' 
  | 'MEDICINE_ARCHIVE'
  | 'BATCH_CREATE'
  | 'PRICE_CHANGE' 
  | 'STOCK_ADJUST' 
  | 'SALE_COMPLETED' 
  | 'SALE_RETURN' 
  | 'PURCHASE_RECEIVED' 
  | 'PURCHASE_RETURN' 
  | 'EXPENSE_RECORDED' 
  | 'USER_CREATED' 
  | 'USER_UPDATED'
  | 'PERMISSION_CHANGE' 
  | 'CUSTOMER_CREATED'
  | 'CUSTOMER_PAYMENT'
  | 'SUPPLIER_CREATED'
  | 'BACKUP_CREATED' 
  | 'BACKUP_RESTORED' 
  | 'SETTINGS_UPDATE' 
  | 'REMOTE_SYNC' 
  | 'EXPIRED_OVERRIDE_SALE';

export interface PharmacySettings {
  name: string;
  tagline: string;
  address: string;
  location: string;
  phone: string;
  altPhone?: string;
  email: string;
  tinNumber: string;
  vrnNumber?: string;
  licenseNumber: string;
  businessHours: string;
  receiptHeader: string;
  receiptFooter: string;
  currency: string;
  currencySymbol: string;
  timezone: string;
  language: 'en' | 'sw';
  lowStockThreshold: number;
  expiryWarningDays: number; // e.g. 30, 60, 90
  allowAdminExpiredOverride: boolean;
  setupCompleted: boolean;
  isTestMode: boolean;
  autoBackupIntervalHours: number;
  lastBackupDate?: string;
  serverIp?: string;
  port: number;
}

export interface User {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  phone?: string;
  email?: string;
  status: 'active' | 'suspended';
  createdAt: string;
  lastLoginAt?: string;
  passwordHash: string;
}

export interface Medicine {
  id: string;
  productCode: string;
  name: string;
  genericName: string;
  brandName?: string;
  category: string;
  dosageForm: string; // Tablets, Capsules, Syrup, Injection, Ointment, etc.
  strength: string; // e.g. 500mg, 10mg/ml
  unit: string; // Strip, Bottle, Box, Vial, Ampoule, Tube, Piece, etc.
  barcode?: string;
  prescriptionRequired: boolean;
  storageLocation: string; // Shelf A-1, Fridge, etc.
  minStockLevel: number;
  description?: string;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface Batch {
  id: string;
  medicineId: string;
  medicineName?: string;
  batchNumber: string;
  purchasePrice: number; // Cost per unit in TZS
  sellingPrice: number; // Selling price per unit in TZS
  initialQuantity: number;
  currentQuantity: number;
  expiryDate: string; // YYYY-MM-DD
  supplierId?: string;
  supplierName?: string;
  purchaseDate: string;
  invoiceNumber?: string;
  status: 'active' | 'expired' | 'depleted' | 'quarantined';
  notes?: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  timestamp: string;
  medicineId: string;
  medicineName: string;
  batchId: string;
  batchNumber: string;
  previousQuantity: number;
  quantityChanged: number; // positive or negative
  newQuantity: number;
  type: StockMovementType;
  reason: string;
  relatedReferenceId?: string; // invoice # or receipt #
  userId: string;
  userName: string;
}

export interface SaleItem {
  id: string;
  medicineId: string;
  medicineName: string;
  genericName?: string;
  unit: string;
  dosageForm?: string;
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  unitPrice: number;
  costPrice: number;
  quantity: number;
  discount: number; // discount per item or percentage
  total: number;
  profit: number;
}

export interface Sale {
  id: string;
  receiptNumber: string;
  timestamp: string;
  cashierId: string;
  cashierName: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  items: SaleItem[];
  subtotal: number;
  totalDiscount: number;
  totalAmount: number; // Revenue
  totalCost: number; // COGS
  netProfit: number; // Revenue - COGS
  paymentMethod: PaymentMethod;
  mobileProvider?: MobileMoneyProvider;
  mobileReference?: string;
  amountPaid: number;
  changeGiven: number;
  isCreditSale: boolean;
  creditStatus?: 'paid' | 'partial' | 'unpaid';
  notes?: string;
  isReturned?: boolean;
  synced: boolean;
}

export interface PurchaseItem {
  id: string;
  medicineId: string;
  medicineName: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  purchasePrice: number;
  sellingPrice: number;
  totalCost: number;
}

export interface Purchase {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  supplierName: string;
  purchaseDate: string;
  items: PurchaseItem[];
  totalCost: number;
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  amountPaid: number;
  balanceDue: number;
  notes?: string;
  receivedByUserId: string;
  receivedByUserName: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  company: string;
  phone: string;
  email?: string;
  address?: string;
  tinVat?: string;
  balanceOwed: number;
  notes?: string;
  status: 'active' | 'archived';
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  nationalId?: string;
  creditBalance: number;
  creditLimit: number;
  notes?: string;
  createdAt: string;
}

export type CreditPayment = CustomerPayment;

export interface CustomerPayment {
  id: string;
  receiptNumber: string;
  customerId: string;
  customerName: string;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  reference?: string;
  date: string;
  receivedByUserId: string;
  receivedByUserName: string;
  previousBalance: number;
  newBalance: number;
  notes?: string;
}

export interface ReturnItem {
  medicineId: string;
  medicineName: string;
  batchId: string;
  batchNumber: string;
  quantityReturned: number;
  unitPrice: number;
  refundAmount: number;
}

export interface SaleReturn {
  id: string;
  returnNumber: string;
  originalReceiptNumber: string;
  saleId: string;
  date: string;
  items: ReturnItem[];
  totalRefund: number;
  reason: string;
  processedByUserId: string;
  processedByUserName: string;
  createdAt: string;
}

export interface PurchaseReturnItem {
  medicineId: string;
  medicineName: string;
  batchId: string;
  batchNumber: string;
  quantityReturned: number;
  unitCost: number;
  totalCredit: number;
}

export interface PurchaseReturn {
  id: string;
  returnNumber: string;
  originalPurchaseId?: string;
  supplierId: string;
  supplierName: string;
  date: string;
  items: PurchaseReturnItem[];
  totalCredit: number;
  reason: string;
  processedByUserId: string;
  processedByUserName: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  title?: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  description?: string;
  referenceNumber?: string;
  paymentMethod?: string;
  recordedByUserId: string;
  recordedByUserName: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  actionType: ActionType;
  entityAffected: string;
  details: string;
  ipAddress?: string;
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  status: 'success' | 'failed' | 'pending';
  recordsSyncedCount: number;
  message: string;
}

export interface PharmacyDatabase {
  settings: PharmacySettings;
  users: User[];
  medicines: Medicine[];
  batches: Batch[];
  stockMovements: StockMovement[];
  sales: Sale[];
  purchases: Purchase[];
  suppliers: Supplier[];
  customers: Customer[];
  customerPayments: CustomerPayment[];
  saleReturns: SaleReturn[];
  purchaseReturns: PurchaseReturn[];
  expenses: Expense[];
  auditLogs: AuditLog[];
  syncLogs: SyncLogEntry[];
  version: string;
  lastUpdated: string;
}
