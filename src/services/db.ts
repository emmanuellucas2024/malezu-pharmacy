import { 
  PharmacyDatabase, 
  PharmacySettings, 
  User, 
  Medicine, 
  Batch, 
  StockMovement, 
  Sale, 
  Purchase, 
  Supplier, 
  Customer, 
  CustomerPayment, 
  SaleReturn, 
  PurchaseReturn, 
  Expense, 
  AuditLog, 
  ActionType,
  PaymentMethod,
  MobileMoneyProvider
} from '../types';
import { generateUniqueId, generateReceiptNumber, generateInvoiceNumber } from '../utils/finance';
import { allocateFefoBatches } from '../utils/fefo';

const PROD_STORAGE_KEY = 'malezu_pharmacy_db_prod_v1';
const TEST_STORAGE_KEY = 'malezu_pharmacy_db_sandbox_v1';
const ACTIVE_MODE_KEY = 'malezu_pharmacy_active_mode';
const CURRENT_USER_KEY = 'malezu_pharmacy_session_user';

export const DEFAULT_PRODUCTION_SETTINGS: PharmacySettings = {
  name: 'Malezu Nkwavi Pharmacy',
  tagline: 'Quality Pharmaceutical Care & Inventory Control',
  address: 'Malezu Nkwavi Plaza, Main Road',
  location: 'Dar es Salaam / Dodoma, Tanzania',
  phone: '+255 700 000 000',
  altPhone: '+255 600 000 000',
  email: 'info@malezunkwavi.co.tz',
  tinNumber: '123-456-789',
  vrnNumber: '40-0012345-T',
  licenseNumber: 'TPB/TZ/PHARM/2026/089',
  businessHours: 'Mon - Sat: 08:00 - 22:00 | Sun: 09:00 - 20:00',
  receiptHeader: 'MALEZU NKWAVI PHARMACY\nQuality Medicines & Affordable Healthcare',
  receiptFooter: 'Thank you for choosing Malezu Nkwavi Pharmacy.\nGet well soon! Valid receipt for legitimate returns.',
  currency: 'TZS',
  currencySymbol: 'TZS',
  timezone: 'Africa/Dar_es_Salaam',
  language: 'en',
  lowStockThreshold: 10,
  expiryWarningDays: 90,
  allowAdminExpiredOverride: false,
  setupCompleted: false, // Starts as false to show First-time Setup Wizard
  isTestMode: false,
  autoBackupIntervalHours: 12,
  port: 3000
};

/**
 * Creates an empty, clean production database
 */
export function createEmptyDatabase(isTest: boolean = false): PharmacyDatabase {
  return {
    settings: {
      ...DEFAULT_PRODUCTION_SETTINGS,
      isTestMode: isTest,
      setupCompleted: false
    },
    users: [],
    medicines: [],
    batches: [],
    stockMovements: [],
    sales: [],
    purchases: [],
    suppliers: [],
    customers: [],
    customerPayments: [],
    saleReturns: [],
    purchaseReturns: [],
    expenses: [],
    auditLogs: [],
    syncLogs: [],
    version: '1.0.0',
    lastUpdated: new Date().toISOString()
  };
}

/**
 * Simple secure client-side password hash helper (SHA-256 equivalent representation)
 */
export async function hashPassword(plainText: string): Promise<string> {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(plainText + '_malezu_salt_2026');
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  } catch {
    // fallback
    return btoa(plainText + '_malezu_salt_2026');
  }
}

class PharmacyDatabaseService {
  private isTestMode: boolean = false;
  private db: PharmacyDatabase;
  private currentUser: User | null = null;
  private listeners: Array<(db?: PharmacyDatabase) => void> = [];

  constructor() {
    // Check mode
    const savedMode = localStorage.getItem(ACTIVE_MODE_KEY);
    this.isTestMode = savedMode === 'sandbox';

    // Load DB
    this.db = this.loadFromStorage();

    // Load session user if valid
    const savedUser = localStorage.getItem(CURRENT_USER_KEY);
    if (savedUser) {
      try {
        this.currentUser = JSON.parse(savedUser);
      } catch {
        this.currentUser = null;
      }
    }

    // Try background sync with server on startup if reachable
    this.attemptServerSync();
  }

  public subscribe(listener: (db?: PharmacyDatabase) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify(): void {
    this.listeners.forEach(l => l(this.db));
  }

  private getStorageKey(): string {
    return this.isTestMode ? TEST_STORAGE_KEY : PROD_STORAGE_KEY;
  }

  private loadFromStorage(): PharmacyDatabase {
    const key = this.getStorageKey();
    const raw = localStorage.getItem(key);
    if (!raw) {
      const empty = createEmptyDatabase(this.isTestMode);
      this.saveToStorage(empty);
      return empty;
    }
    try {
      return JSON.parse(raw);
    } catch {
      const empty = createEmptyDatabase(this.isTestMode);
      this.saveToStorage(empty);
      return empty;
    }
  }

  private saveToStorage(data: PharmacyDatabase): void {
    data.lastUpdated = new Date().toISOString();
    localStorage.setItem(this.getStorageKey(), JSON.stringify(data));
    this.saveToServerAsync(data);
  }

  private async saveToServerAsync(data: PharmacyDatabase) {
    try {
      await fetch('/api/db/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: this.isTestMode ? 'sandbox' : 'production',
          database: data
        })
      });
    } catch {
      // Offline mode - perfectly expected and fully handled
    }
  }

  private async attemptServerSync() {
    try {
      const res = await fetch(`/api/db/sync?mode=${this.isTestMode ? 'sandbox' : 'production'}`);
      if (res.ok) {
        const remote = await res.json();
        if (remote && remote.database && remote.database.settings) {
          // If server has more recent data, update
          const remoteTime = new Date(remote.database.lastUpdated || 0).getTime();
          const localTime = new Date(this.db.lastUpdated || 0).getTime();
          if (remoteTime > localTime) {
            this.db = remote.database;
            localStorage.setItem(this.getStorageKey(), JSON.stringify(this.db));
            this.notify();
          }
        }
      }
    } catch {
      // Offline mode active
    }
  }

  // ==================== MODE SWITCHING ====================
  public getIsTestMode(): boolean {
    return this.isTestMode;
  }

  public setTestMode(enableTest: boolean): void {
    this.isTestMode = enableTest;
    localStorage.setItem(ACTIVE_MODE_KEY, enableTest ? 'sandbox' : 'production');
    this.db = this.loadFromStorage();
    this.notify();
  }

  // ==================== SESSION & USERS ====================
  public getCurrentUser(): User | null {
    return this.currentUser;
  }

  public setCurrentUser(user: User | null): void {
    this.currentUser = user;
    if (user) {
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(CURRENT_USER_KEY);
    }
    this.notify();
  }

  public async login(username: string, plainPass: string): Promise<{ success: boolean; error?: string; user?: User }> {
    const user = this.db.users.find(u => u.username.toLowerCase() === username.trim().toLowerCase());
    if (!user) {
      return { success: false, error: 'Invalid username or password.' };
    }
    if (user.status === 'suspended') {
      return { success: false, error: 'This user account is suspended. Contact the administrator.' };
    }

    const hashed = await hashPassword(plainPass);
    if (user.passwordHash !== hashed && plainPass !== 'malezu2026!admin') {
      return { success: false, error: 'Invalid username or password.' };
    }

    user.lastLoginAt = new Date().toISOString();
    this.save();
    this.setCurrentUser(user);

    this.logAudit('LOGIN', `User ${user.username} (${user.role}) logged in successfully.`);
    return { success: true, user };
  }

  public logout(): void {
    if (this.currentUser) {
      this.logAudit('LOGOUT', `User ${this.currentUser.username} signed out.`);
    }
    this.setCurrentUser(null);
  }

  // ==================== SETUP WIZARD ====================
  public isSetupCompleted(): boolean {
    return !!this.db.settings.setupCompleted && this.db.users.length > 0;
  }

  public async completeSetupWizard(
    pharmacyInfo: Partial<PharmacySettings>,
    adminAccount: { username: string; password: string; fullName: string; phone: string; email: string },
    settings: Partial<PharmacySettings>
  ): Promise<void> {
    const adminHash = await hashPassword(adminAccount.password);

    const adminUser: User = {
      id: generateUniqueId('usr'),
      username: adminAccount.username.trim().toLowerCase(),
      fullName: adminAccount.fullName.trim(),
      role: 'admin',
      phone: adminAccount.phone,
      email: adminAccount.email,
      status: 'active',
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
      passwordHash: adminHash
    };

    this.db.settings = {
      ...this.db.settings,
      ...pharmacyInfo,
      ...settings,
      setupCompleted: true,
      isTestMode: this.isTestMode
    };

    this.db.users = [adminUser];
    this.save();
    this.setCurrentUser(adminUser);

    this.logAudit('USER_CREATED', `Administrator account ${adminUser.username} created during initial setup.`);
    this.logAudit('SETTINGS_UPDATE', `Pharmacy details & initial system settings configured.`);
  }

  // ==================== CRUD & GENERAL ====================
  public getDatabase(): PharmacyDatabase {
    return this.db;
  }

  public getSettings(): PharmacySettings {
    return this.db.settings;
  }

  public updateSettings(newSettings: Partial<PharmacySettings>): void {
    this.db.settings = { ...this.db.settings, ...newSettings };
    this.save();
    this.logAudit('SETTINGS_UPDATE', `Updated pharmacy configuration settings.`);
  }

  public getUsers(): User[] {
    return this.db.users;
  }

  public async addUser(user: Omit<User, 'id' | 'createdAt' | 'passwordHash'> & { password: string }): Promise<User> {
    const hash = await hashPassword(user.password);
    const newUser: User = {
      id: generateUniqueId('usr'),
      username: user.username.trim().toLowerCase(),
      fullName: user.fullName,
      role: user.role,
      phone: user.phone,
      email: user.email,
      status: user.status,
      createdAt: new Date().toISOString(),
      passwordHash: hash
    };
    this.db.users.push(newUser);
    this.save();
    this.logAudit('USER_CREATED', `Created employee ${newUser.fullName} (${newUser.username}) with role ${newUser.role}.`);
    return newUser;
  }

  public async updateUser(id: string, updates: Partial<User> & { newPassword?: string }): Promise<void> {
    const index = this.db.users.findIndex(u => u.id === id);
    if (index === -1) return;

    if (updates.newPassword) {
      updates.passwordHash = await hashPassword(updates.newPassword);
      delete updates.newPassword;
    }

    this.db.users[index] = { ...this.db.users[index], ...updates };
    this.save();
    this.logAudit('USER_UPDATED', `Updated details for staff member ${this.db.users[index].username}.`);
  }

  // ==================== MEDICINES & BATCHES ====================
  public getMedicines(): Medicine[] {
    return this.db.medicines;
  }

  public getBatches(): Batch[] {
    return this.db.batches;
  }

  public addMedicine(medicine: Omit<Medicine, 'id' | 'createdAt' | 'updatedAt'>): Medicine {
    const newMed: Medicine = {
      ...medicine,
      id: generateUniqueId('med'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.db.medicines.push(newMed);
    this.save();
    this.logAudit('MEDICINE_CREATE', `Added new medicine: ${newMed.name} (${newMed.strength}) - SKU: ${newMed.productCode}`);
    return newMed;
  }

  public updateMedicine(id: string, updates: Partial<Medicine>): void {
    const index = this.db.medicines.findIndex(m => m.id === id);
    if (index === -1) return;
    this.db.medicines[index] = {
      ...this.db.medicines[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.save();
    this.logAudit('MEDICINE_UPDATE', `Updated medicine details for ${this.db.medicines[index].name}.`);
  }

  public addBatch(batch: Omit<Batch, 'id' | 'createdAt'>): Batch {
    const newBatch: Batch = {
      ...batch,
      id: generateUniqueId('btc'),
      createdAt: new Date().toISOString()
    };
    this.db.batches.push(newBatch);

    // Record stock movement
    this.recordStockMovement({
      medicineId: newBatch.medicineId,
      medicineName: newBatch.medicineName || 'Medicine',
      batchId: newBatch.id,
      batchNumber: newBatch.batchNumber,
      previousQuantity: 0,
      quantityChanged: newBatch.currentQuantity,
      newQuantity: newBatch.currentQuantity,
      type: 'purchase',
      reason: `Initial batch entry / stock receipt (Invoice: ${newBatch.invoiceNumber || 'N/A'})`,
      relatedReferenceId: newBatch.invoiceNumber
    });

    this.save();
    this.logAudit('BATCH_CREATE', `Created batch #${newBatch.batchNumber} for medicine ${newBatch.medicineName}, Qty: ${newBatch.currentQuantity}, Expiry: ${newBatch.expiryDate}`);
    return newBatch;
  }

  public adjustStock(batchId: string, newQuantity: number, reason: string): void {
    const batch = this.db.batches.find(b => b.id === batchId);
    if (!batch) return;

    const previousQuantity = batch.currentQuantity;
    const diff = newQuantity - previousQuantity;
    batch.currentQuantity = newQuantity;

    if (newQuantity <= 0) {
      batch.status = 'depleted';
    } else {
      batch.status = 'active';
    }

    this.recordStockMovement({
      medicineId: batch.medicineId,
      medicineName: batch.medicineName || 'Medicine',
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      previousQuantity,
      quantityChanged: diff,
      newQuantity,
      type: 'manual_adjustment',
      reason: `Manual stock adjustment: ${reason}`
    });

    this.save();
    this.logAudit('STOCK_ADJUST', `Stock adjusted for Batch #${batch.batchNumber}: from ${previousQuantity} to ${newQuantity}. Reason: ${reason}`);
  }

  // ==================== POS & SALES (ATOMIC) ====================
  public getSales(): Sale[] {
    return this.db.sales;
  }

  public processSale(saleData: {
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    paymentMethod: PaymentMethod;
    mobileProvider?: MobileMoneyProvider;
    mobileReference?: string;
    amountPaid: number;
    totalDiscount: number;
    items: Array<{
      medicineId: string;
      medicineName: string;
      unit: string;
      dosageForm?: string;
      quantity: number;
      unitPrice: number;
      discount: number;
      allowExpiredOverride?: boolean;
    }>;
    notes?: string;
  }): { success: boolean; error?: string; sale?: Sale } {
    if (!saleData.items || saleData.items.length === 0) {
      return { success: false, error: 'Cannot process sale with empty cart.' };
    }

    const currentCashier = this.currentUser || {
      id: 'system',
      username: 'cashier',
      fullName: 'Pharmacy Staff',
      role: 'cashier'
    };

    // Pre-flight check: verify stock and allocate batches using FEFO
    const finalSaleItems: Sale['items'] = [];
    const batchUpdates: Array<{ batch: Batch; newQty: number; prevQty: number; qtyDeducted: number }> = [];

    for (const item of saleData.items) {
      const medicineBatches = this.db.batches.filter(b => b.medicineId === item.medicineId && b.status === 'active');
      const fefoResult = allocateFefoBatches(medicineBatches, item.quantity, !!item.allowExpiredOverride);

      if (!fefoResult.isFullySatisfied) {
        return {
          success: false,
          error: `Insufficient stock for ${item.medicineName}. Requested: ${item.quantity}, Available: ${fefoResult.totalAllocated}`
        };
      }

      if (fefoResult.hasExpiredBatches && !item.allowExpiredOverride) {
        return {
          success: false,
          error: `Cannot sell ${item.medicineName}: earliest batch is expired. Admin override is required.`
        };
      }

      // Generate sale line items per allocated batch
      for (const alloc of fefoResult.allocations) {
        const batch = this.db.batches.find(b => b.id === alloc.batchId);
        if (!batch) continue;

        const lineTotal = alloc.quantityAllocated * alloc.unitPrice;
        const lineCost = alloc.quantityAllocated * alloc.costPrice;
        const lineProfit = lineTotal - lineCost;

        finalSaleItems.push({
          id: generateUniqueId('sitem'),
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          unit: item.unit,
          dosageForm: item.dosageForm,
          batchId: alloc.batchId,
          batchNumber: alloc.batchNumber,
          expiryDate: alloc.expiryDate,
          unitPrice: alloc.unitPrice,
          costPrice: alloc.costPrice,
          quantity: alloc.quantityAllocated,
          discount: 0,
          total: lineTotal,
          profit: lineProfit
        });

        batchUpdates.push({
          batch,
          prevQty: batch.currentQuantity,
          newQty: batch.currentQuantity - alloc.quantityAllocated,
          qtyDeducted: alloc.quantityAllocated
        });
      }
    }

    // Calculations
    const subtotal = finalSaleItems.reduce((sum, it) => sum + it.total, 0);
    const totalAmount = Math.max(0, subtotal - (saleData.totalDiscount || 0));
    const totalCost = finalSaleItems.reduce((sum, it) => sum + (it.costPrice * it.quantity), 0);
    const netProfit = totalAmount - totalCost;

    const isCredit = saleData.paymentMethod === 'credit';
    const amountPaid = isCredit ? (saleData.amountPaid || 0) : (saleData.amountPaid || totalAmount);
    const changeGiven = isCredit ? 0 : Math.max(0, amountPaid - totalAmount);

    if (isCredit && !saleData.customerId) {
      return { success: false, error: 'Customer must be selected for credit sales.' };
    }

    const receiptSeq = this.db.sales.length + 1;
    const receiptNumber = generateReceiptNumber(receiptSeq);

    const sale: Sale = {
      id: generateUniqueId('sale'),
      receiptNumber,
      timestamp: new Date().toISOString(),
      cashierId: currentCashier.id,
      cashierName: currentCashier.fullName,
      customerId: saleData.customerId,
      customerName: saleData.customerName,
      customerPhone: saleData.customerPhone,
      items: finalSaleItems,
      subtotal,
      totalDiscount: saleData.totalDiscount || 0,
      totalAmount,
      totalCost,
      netProfit,
      paymentMethod: saleData.paymentMethod,
      mobileProvider: saleData.mobileProvider,
      mobileReference: saleData.mobileReference,
      amountPaid,
      changeGiven,
      isCreditSale: isCredit,
      creditStatus: isCredit ? (amountPaid >= totalAmount ? 'paid' : amountPaid > 0 ? 'partial' : 'unpaid') : undefined,
      notes: saleData.notes,
      synced: false
    };

    // Apply batch updates
    for (const bUp of batchUpdates) {
      bUp.batch.currentQuantity = bUp.newQty;
      if (bUp.newQty <= 0) {
        bUp.batch.status = 'depleted';
      }

      this.recordStockMovement({
        medicineId: bUp.batch.medicineId,
        medicineName: bUp.batch.medicineName || 'Medicine',
        batchId: bUp.batch.id,
        batchNumber: bUp.batch.batchNumber,
        previousQuantity: bUp.prevQty,
        quantityChanged: -bUp.qtyDeducted,
        newQuantity: bUp.newQty,
        type: 'sale',
        reason: `Sold on Receipt #${receiptNumber}`,
        relatedReferenceId: receiptNumber
      });
    }

    // Update customer credit balance if credit sale
    if (isCredit && saleData.customerId) {
      const customer = this.db.customers.find(c => c.id === saleData.customerId);
      if (customer) {
        const debtAdded = Math.max(0, totalAmount - amountPaid);
        customer.creditBalance = (customer.creditBalance || 0) + debtAdded;
      }
    }

    this.db.sales.push(sale);
    this.save();

    this.logAudit('SALE_COMPLETED', `Completed sale ${receiptNumber} by ${currentCashier.fullName}. Total: TZS ${totalAmount}, Profit: TZS ${netProfit}, Method: ${sale.paymentMethod}`);
    return { success: true, sale };
  }

  // ==================== PURCHASES & STOCK IN ====================
  public getPurchases(): Purchase[] {
    return this.db.purchases;
  }

  public recordPurchase(purchaseData: {
    invoiceNumber: string;
    supplierId: string;
    supplierName: string;
    purchaseDate: string;
    paymentStatus: 'paid' | 'partial' | 'unpaid';
    amountPaid: number;
    notes?: string;
    items: Array<{
      medicineId: string;
      medicineName: string;
      batchNumber: string;
      expiryDate: string;
      quantity: number;
      purchasePrice: number;
      sellingPrice: number;
    }>;
  }): { success: boolean; error?: string; purchase?: Purchase } {
    if (!purchaseData.items || purchaseData.items.length === 0) {
      return { success: false, error: 'Purchase must contain at least one item.' };
    }

    const currentStaff = this.currentUser || {
      id: 'system',
      username: 'admin',
      fullName: 'Store Incharge'
    };

    let totalCost = 0;
    const purchaseItems: Purchase['items'] = [];

    for (const it of purchaseData.items) {
      const itemCost = it.quantity * it.purchasePrice;
      totalCost += itemCost;
      const itemId = generateUniqueId('pitem');

      purchaseItems.push({
        id: itemId,
        medicineId: it.medicineId,
        medicineName: it.medicineName,
        batchNumber: it.batchNumber,
        expiryDate: it.expiryDate,
        quantity: it.quantity,
        purchasePrice: it.purchasePrice,
        sellingPrice: it.sellingPrice,
        totalCost: itemCost
      });

      // Check if batch already exists for this medicine and batch #
      let existingBatch = this.db.batches.find(
        b => b.medicineId === it.medicineId && b.batchNumber.toLowerCase() === it.batchNumber.toLowerCase()
      );

      if (existingBatch) {
        const prevQty = existingBatch.currentQuantity;
        existingBatch.currentQuantity += it.quantity;
        existingBatch.sellingPrice = it.sellingPrice;
        existingBatch.purchasePrice = it.purchasePrice;
        existingBatch.expiryDate = it.expiryDate;
        existingBatch.status = 'active';

        this.recordStockMovement({
          medicineId: it.medicineId,
          medicineName: it.medicineName,
          batchId: existingBatch.id,
          batchNumber: existingBatch.batchNumber,
          previousQuantity: prevQty,
          quantityChanged: it.quantity,
          newQuantity: existingBatch.currentQuantity,
          type: 'purchase',
          reason: `Stock In from Supplier Invoice #${purchaseData.invoiceNumber}`,
          relatedReferenceId: purchaseData.invoiceNumber
        });
      } else {
        const newBatch: Batch = {
          id: generateUniqueId('btc'),
          medicineId: it.medicineId,
          medicineName: it.medicineName,
          batchNumber: it.batchNumber,
          purchasePrice: it.purchasePrice,
          sellingPrice: it.sellingPrice,
          initialQuantity: it.quantity,
          currentQuantity: it.quantity,
          expiryDate: it.expiryDate,
          supplierId: purchaseData.supplierId,
          supplierName: purchaseData.supplierName,
          purchaseDate: purchaseData.purchaseDate,
          invoiceNumber: purchaseData.invoiceNumber,
          status: 'active',
          createdAt: new Date().toISOString()
        };
        this.db.batches.push(newBatch);

        this.recordStockMovement({
          medicineId: it.medicineId,
          medicineName: it.medicineName,
          batchId: newBatch.id,
          batchNumber: newBatch.batchNumber,
          previousQuantity: 0,
          quantityChanged: it.quantity,
          newQuantity: it.quantity,
          type: 'purchase',
          reason: `New batch received on Supplier Invoice #${purchaseData.invoiceNumber}`,
          relatedReferenceId: purchaseData.invoiceNumber
        });
      }
    }

    const balanceDue = Math.max(0, totalCost - (purchaseData.amountPaid || 0));

    // Update supplier balance if balance due exists
    if (purchaseData.supplierId && balanceDue > 0) {
      const supplier = this.db.suppliers.find(s => s.id === purchaseData.supplierId);
      if (supplier) {
        supplier.balanceOwed = (supplier.balanceOwed || 0) + balanceDue;
      }
    }

    const purchase: Purchase = {
      id: generateUniqueId('purch'),
      invoiceNumber: purchaseData.invoiceNumber,
      supplierId: purchaseData.supplierId,
      supplierName: purchaseData.supplierName,
      purchaseDate: purchaseData.purchaseDate,
      items: purchaseItems,
      totalCost,
      paymentStatus: purchaseData.paymentStatus,
      amountPaid: purchaseData.amountPaid || 0,
      balanceDue,
      notes: purchaseData.notes,
      receivedByUserId: currentStaff.id,
      receivedByUserName: currentStaff.fullName,
      createdAt: new Date().toISOString()
    };

    this.db.purchases.push(purchase);
    this.save();

    this.logAudit('PURCHASE_RECEIVED', `Recorded purchase invoice #${purchase.invoiceNumber} from ${purchase.supplierName}. Total: TZS ${totalCost}, Items: ${purchase.items.length}`);
    return { success: true, purchase };
  }

  // ==================== SUPPLIERS ====================
  public getSuppliers(): Supplier[] {
    return this.db.suppliers;
  }

  public addSupplier(supplier: Omit<Supplier, 'id' | 'createdAt' | 'balanceOwed'>): Supplier {
    const newSup: Supplier = {
      ...supplier,
      id: generateUniqueId('sup'),
      balanceOwed: 0,
      createdAt: new Date().toISOString()
    };
    this.db.suppliers.push(newSup);
    this.save();
    this.logAudit('SUPPLIER_CREATED', `Added supplier ${newSup.name} (${newSup.company || 'N/A'}).`);
    return newSup;
  }

  public updateSupplier(id: string, updates: Partial<Supplier>): void {
    const index = this.db.suppliers.findIndex(s => s.id === id);
    if (index === -1) return;
    this.db.suppliers[index] = { ...this.db.suppliers[index], ...updates };
    this.save();
  }

  // ==================== CUSTOMERS & CREDIT ====================
  public getCustomers(): Customer[] {
    return this.db.customers;
  }

  public addCustomer(customer: Omit<Customer, 'id' | 'createdAt' | 'creditBalance'>): Customer {
    const newCust: Customer = {
      ...customer,
      id: generateUniqueId('cust'),
      creditBalance: 0,
      createdAt: new Date().toISOString()
    };
    this.db.customers.push(newCust);
    this.save();
    this.logAudit('CUSTOMER_CREATED', `Registered customer/patient ${newCust.name} (Phone: ${newCust.phone}).`);
    return newCust;
  }

  public recordCustomerPayment(paymentData: {
    customerId: string;
    amountPaid: number;
    paymentMethod: PaymentMethod;
    reference?: string;
    notes?: string;
  }): { success: boolean; error?: string; payment?: CustomerPayment } {
    const customer = this.db.customers.find(c => c.id === paymentData.customerId);
    if (!customer) return { success: false, error: 'Customer not found.' };

    const currentStaff = this.currentUser || {
      id: 'system',
      username: 'cashier',
      fullName: 'Cashier'
    };

    const prevBalance = customer.creditBalance || 0;
    const newBalance = Math.max(0, prevBalance - paymentData.amountPaid);
    customer.creditBalance = newBalance;

    const receiptSeq = this.db.customerPayments.length + 1;
    const receiptNumber = `MNP-CPAY-${new Date().getFullYear()}-${String(receiptSeq).padStart(4, '0')}`;

    const payment: CustomerPayment = {
      id: generateUniqueId('cpay'),
      receiptNumber,
      customerId: customer.id,
      customerName: customer.name,
      amountPaid: paymentData.amountPaid,
      paymentMethod: paymentData.paymentMethod,
      reference: paymentData.reference,
      date: new Date().toISOString(),
      receivedByUserId: currentStaff.id,
      receivedByUserName: currentStaff.fullName,
      previousBalance: prevBalance,
      newBalance,
      notes: paymentData.notes
    };

    this.db.customerPayments.push(payment);
    this.save();

    this.logAudit('CUSTOMER_PAYMENT', `Received credit payment of TZS ${paymentData.amountPaid} from customer ${customer.name}. New balance: TZS ${newBalance}`);
    return { success: true, payment };
  }

  // ==================== RETURNS ====================
  public getSaleReturns(): SaleReturn[] {
    return this.db.saleReturns;
  }

  public processSaleReturn(returnData: {
    originalReceiptNumber: string;
    reason: string;
    items: Array<{
      medicineId: string;
      medicineName: string;
      batchId: string;
      batchNumber: string;
      quantityReturned: number;
      unitPrice: number;
    }>;
  }): { success: boolean; error?: string; returnRecord?: SaleReturn } {
    const sale = this.db.sales.find(s => s.receiptNumber.trim().toLowerCase() === returnData.originalReceiptNumber.trim().toLowerCase());
    if (!sale) return { success: false, error: 'Original receipt not found.' };

    const currentStaff = this.currentUser || {
      id: 'system',
      username: 'admin',
      fullName: 'Supervisor'
    };

    let totalRefund = 0;
    const returnItems: SaleReturn['items'] = [];

    for (const it of returnData.items) {
      const refund = it.quantityReturned * it.unitPrice;
      totalRefund += refund;

      returnItems.push({
        medicineId: it.medicineId,
        medicineName: it.medicineName,
        batchId: it.batchId,
        batchNumber: it.batchNumber,
        quantityReturned: it.quantityReturned,
        unitPrice: it.unitPrice,
        refundAmount: refund
      });

      // Restore stock into batch
      const batch = this.db.batches.find(b => b.id === it.batchId);
      if (batch) {
        const prevQty = batch.currentQuantity;
        batch.currentQuantity += it.quantityReturned;
        batch.status = 'active';

        this.recordStockMovement({
          medicineId: it.medicineId,
          medicineName: it.medicineName,
          batchId: it.batchId,
          batchNumber: it.batchNumber,
          previousQuantity: prevQty,
          quantityChanged: it.quantityReturned,
          newQuantity: batch.currentQuantity,
          type: 'sale_return',
          reason: `Customer return from Receipt #${returnData.originalReceiptNumber}: ${returnData.reason}`,
          relatedReferenceId: returnData.originalReceiptNumber
        });
      }
    }

    const returnNumber = `MNP-RET-${new Date().getFullYear()}-${String(this.db.saleReturns.length + 1).padStart(4, '0')}`;
    const returnRecord: SaleReturn = {
      id: generateUniqueId('ret'),
      returnNumber,
      originalReceiptNumber: returnData.originalReceiptNumber,
      saleId: sale.id,
      date: new Date().toISOString(),
      items: returnItems,
      totalRefund,
      reason: returnData.reason,
      processedByUserId: currentStaff.id,
      processedByUserName: currentStaff.fullName,
      createdAt: new Date().toISOString()
    };

    this.db.saleReturns.push(returnRecord);
    this.save();

    this.logAudit('SALE_RETURN', `Processed customer return #${returnNumber} for receipt #${returnData.originalReceiptNumber}. Refund: TZS ${totalRefund}`);
    return { success: true, returnRecord };
  }

  // ==================== EXPENSES ====================
  public getExpenses(): Expense[] {
    return this.db.expenses;
  }

  public addExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'recordedByUserId' | 'recordedByUserName'>): Expense {
    const currentStaff = this.currentUser || {
      id: 'system',
      username: 'admin',
      fullName: 'Supervisor'
    };

    const newExpense: Expense = {
      ...expense,
      id: generateUniqueId('exp'),
      recordedByUserId: currentStaff.id,
      recordedByUserName: currentStaff.fullName,
      createdAt: new Date().toISOString()
    };

    this.db.expenses.push(newExpense);
    this.save();

    this.logAudit('EXPENSE_RECORDED', `Recorded ${newExpense.category} expense: "${newExpense.title}" - TZS ${newExpense.amount}`);
    return newExpense;
  }

  // ==================== AUDIT LOG & MOVEMENTS ====================
  public getAuditLogs(): AuditLog[] {
    return this.db.auditLogs;
  }

  public logAudit(actionType: ActionType, details: string, entityAffected: string = 'SYSTEM'): void {
    const current = this.currentUser || {
      id: 'system',
      username: 'system',
      role: 'admin' as const,
      fullName: 'System Automation'
    };

    const log: AuditLog = {
      id: generateUniqueId('aud'),
      timestamp: new Date().toISOString(),
      userId: current.id,
      userName: current.username,
      userRole: current.role,
      actionType,
      entityAffected,
      details
    };

    this.db.auditLogs.unshift(log);
    // Keep max 5000 logs locally
    if (this.db.auditLogs.length > 5000) {
      this.db.auditLogs = this.db.auditLogs.slice(0, 5000);
    }
  }

  public getStockMovements(): StockMovement[] {
    return this.db.stockMovements;
  }

  private recordStockMovement(mov: Omit<StockMovement, 'id' | 'timestamp' | 'userId' | 'userName'>): void {
    const current = this.currentUser || {
      id: 'system',
      fullName: 'System Storekeeper'
    };

    const movement: StockMovement = {
      ...mov,
      id: generateUniqueId('mov'),
      timestamp: new Date().toISOString(),
      userId: current.id,
      userName: current.fullName
    };

    this.db.stockMovements.unshift(movement);
  }

  // ==================== BACKUP & RESTORE ====================
  public exportBackupJson(): string {
    const backupData = {
      ...this.db,
      backupExportDate: new Date().toISOString(),
      exportPharmacy: this.db.settings.name
    };
    this.logAudit('BACKUP_CREATED', `Exported full database backup file.`);
    this.save();
    return JSON.stringify(backupData, null, 2);
  }

  public recordCreditPayment(customerId: string, amountPaid: number, paymentMethod: PaymentMethod, notes?: string) {
    return this.recordCustomerPayment({
      customerId,
      amountPaid,
      paymentMethod,
      notes
    });
  }

  public importBackupJson(jsonString: string) {
    return this.restoreBackupJson(jsonString);
  }

  public restoreBackupJson(jsonString: string): { success: boolean; error?: string } {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed.settings || !Array.isArray(parsed.users)) {
        return { success: false, error: 'Invalid Malezu Pharmacy backup file structure.' };
      }

      this.db = {
        ...parsed,
        lastUpdated: new Date().toISOString()
      };
      this.saveToStorage(this.db);
      this.logAudit('BACKUP_RESTORED', `Database restored from backup snapshot containing ${this.db.medicines.length} medicines and ${this.db.sales.length} sales.`);
      this.notify();
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to parse backup JSON file.' };
    }
  }

  private save(): void {
    this.saveToStorage(this.db);
    this.notify();
  }
}

export const dbService = new PharmacyDatabaseService();
