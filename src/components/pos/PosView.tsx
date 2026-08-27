import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, 
  Barcode, 
  ShoppingCart, 
  Trash2, 
  Plus, 
  Minus, 
  DollarSign, 
  CreditCard, 
  Smartphone, 
  User as UserIcon, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  ArrowRight,
  Printer,
  Sparkles,
  ShieldAlert,
  UserPlus
} from 'lucide-react';
import { PharmacyDatabase, Medicine, Batch, PaymentMethod, MobileMoneyProvider, Sale, UserRole } from '../../types';
import { dbService } from '../../services/db';
import { formatTZS, formatDateOnly } from '../../utils/finance';
import { allocateFefoBatches, getMedicineStockStats, getDaysUntilExpiry } from '../../utils/fefo';
import { translations, Language } from '../../i18n/translations';
import { ReceiptModal } from './ReceiptModal';

interface PosViewProps {
  db: PharmacyDatabase;
  currentLang: Language;
  userRole?: UserRole;
}

interface CartItem {
  medicine: Medicine;
  quantity: number;
  unitPrice: number;
  discount: number;
  allowExpiredOverride?: boolean;
}

export const PosView: React.FC<PosViewProps> = ({ db, currentLang, userRole }) => {
  const t = translations[currentLang];
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [mobileProvider, setMobileProvider] = useState<MobileMoneyProvider>('M-Pesa');
  const [mobileRef, setMobileRef] = useState<string>('');
  const [amountReceived, setAmountReceived] = useState<string>('');
  const [totalDiscount, setTotalDiscount] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  
  // Modals & Feedback
  const [lastCompletedSale, setLastCompletedSale] = useState<Sale | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [showQuickCustomerModal, setShowQuickCustomerModal] = useState<boolean>(false);

  // Quick Customer State
  const [newCustName, setNewCustName] = useState<string>('');
  const [newCustPhone, setNewCustPhone] = useState<string>('');

  const medicines = db.medicines || [];
  const batches = db.batches || [];
  const customers = db.customers || [];

  // Filter medicines based on search
  const filteredMedicines = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return medicines
      .filter(m => {
        if (m.status === 'archived') return false;
        return (
          m.name.toLowerCase().includes(q) ||
          m.genericName.toLowerCase().includes(q) ||
          (m.brandName && m.brandName.toLowerCase().includes(q)) ||
          (m.barcode && m.barcode.includes(q)) ||
          m.productCode.toLowerCase().includes(q)
        );
      })
      .slice(0, 15);
  }, [medicines, searchQuery]);

  // Keyboard shortcut handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        handleCompleteSale();
      } else if (e.key === 'Escape') {
        if (cart.length > 0 && confirm('Clear current cart?')) {
          setCart([]);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart]);

  // Handle Barcode enter key
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      // Check exact barcode match first
      const exactBarcodeMatch = medicines.find(
        m => m.barcode && m.barcode.trim() === searchQuery.trim() && m.status === 'active'
      );
      if (exactBarcodeMatch) {
        addToCart(exactBarcodeMatch);
        setSearchQuery('');
      } else if (filteredMedicines.length === 1) {
        addToCart(filteredMedicines[0]);
        setSearchQuery('');
      }
    }
  };

  const addToCart = (med: Medicine) => {
    setErrorMessage('');
    const stats = getMedicineStockStats(med, batches);

    if (stats.totalStock <= 0) {
      setErrorMessage(`Cannot add ${med.name}: Out of stock.`);
      return;
    }

    const existingIndex = cart.findIndex(it => it.medicine.id === med.id);
    if (existingIndex >= 0) {
      const existing = cart[existingIndex];
      const newQty = existing.quantity + 1;
      if (newQty > stats.totalStock) {
        setErrorMessage(`Cannot add more: Only ${stats.totalStock} ${med.unit} available in stock.`);
        return;
      }
      const updated = [...cart];
      updated[existingIndex] = { ...existing, quantity: newQty };
      setCart(updated);
    } else {
      // Find active batch selling price
      const activeBatches = batches.filter(b => b.medicineId === med.id && b.status === 'active' && b.currentQuantity > 0);
      const defaultPrice = activeBatches.length > 0 ? activeBatches[0].sellingPrice : 0;

      setCart([
        ...cart,
        {
          medicine: med,
          quantity: 1,
          unitPrice: defaultPrice,
          discount: 0
        }
      ]);
    }
  };

  const updateQuantity = (index: number, newQty: number) => {
    setErrorMessage('');
    if (newQty <= 0) {
      removeFromCart(index);
      return;
    }
    const item = cart[index];
    const stats = getMedicineStockStats(item.medicine, batches);
    if (newQty > stats.totalStock) {
      setErrorMessage(`Cannot add ${newQty} units: Only ${stats.totalStock} available.`);
      return;
    }
    const updated = [...cart];
    updated[index] = { ...item, quantity: newQty };
    setCart(updated);
  };

  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  // Cart financial totals
  const subtotal = useMemo(() => {
    return cart.reduce((acc, it) => acc + it.quantity * it.unitPrice, 0);
  }, [cart]);

  const grandTotal = useMemo(() => {
    return Math.max(0, subtotal - totalDiscount);
  }, [subtotal, totalDiscount]);

  const changeDue = useMemo(() => {
    const received = Number(amountReceived) || 0;
    return Math.max(0, received - grandTotal);
  }, [amountReceived, grandTotal]);

  const handleQuickAddCustomer = () => {
    if (!newCustName.trim() || !newCustPhone.trim()) return;
    const newCust = dbService.addCustomer({
      name: newCustName.trim(),
      phone: newCustPhone.trim(),
      creditLimit: 200000
    });
    setSelectedCustomerId(newCust.id);
    setNewCustName('');
    setNewCustPhone('');
    setShowQuickCustomerModal(false);
  };

  const handleCompleteSale = () => {
    setErrorMessage('');
    setSuccessMessage('');

    if (cart.length === 0) {
      setErrorMessage('Cart is empty. Please add medicines first.');
      return;
    }

    if (paymentMethod === 'credit') {
      if (!selectedCustomerId) {
        setErrorMessage('Customer account is required for credit sales.');
        return;
      }
      const cust = customers.find(c => c.id === selectedCustomerId);
      if (cust && cust.creditLimit && ((cust.creditBalance || 0) + grandTotal > cust.creditLimit)) {
        if (!confirm(`Warning: Customer credit limit is ${formatTZS(cust.creditLimit)}. Current debt is ${formatTZS(cust.creditBalance)}. Proceed anyway?`)) {
          return;
        }
      }
    }

    const customerObj = customers.find(c => c.id === selectedCustomerId);

    const salePayload = {
      customerId: customerObj ? customerObj.id : undefined,
      customerName: customerObj ? customerObj.name : undefined,
      customerPhone: customerObj ? customerObj.phone : undefined,
      paymentMethod,
      mobileProvider: paymentMethod === 'mobile_money' ? mobileProvider : undefined,
      mobileReference: paymentMethod === 'mobile_money' ? mobileRef : undefined,
      amountPaid: paymentMethod === 'cash' ? (Number(amountReceived) || grandTotal) : grandTotal,
      totalDiscount,
      items: cart.map(it => ({
        medicineId: it.medicine.id,
        medicineName: it.medicine.name,
        unit: it.medicine.unit,
        dosageForm: it.medicine.dosageForm,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discount: it.discount,
        allowExpiredOverride: it.allowExpiredOverride
      })),
      notes
    };

    const res = dbService.processSale(salePayload);

    if (res.success && res.sale) {
      setLastCompletedSale(res.sale);
      setIsReceiptOpen(true);
      setCart([]);
      setAmountReceived('');
      setMobileRef('');
      setTotalDiscount(0);
      setNotes('');
      setSuccessMessage('Sale completed successfully!');
    } else {
      setErrorMessage(res.error || 'Failed to complete sale.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        sale={lastCompletedSale}
        settings={db.settings}
      />

      {/* Quick Customer Register Modal */}
      {showQuickCustomerModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 shadow-xl text-slate-800">
            <h4 className="font-bold text-sm text-slate-900 mb-3 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-emerald-600" />
              Quick Patient / Customer Registration
            </h4>
            <div className="space-y-3">
              <div>
                <label className="block text-2xs font-bold text-slate-500 mb-1">Customer Full Name *</label>
                <input
                  type="text"
                  value={newCustName}
                  onChange={e => setNewCustName(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs focus:outline-hidden focus:border-emerald-500"
                  placeholder="e.g. Juma Bakari"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-2xs font-bold text-slate-500 mb-1">Phone Number *</label>
                <input
                  type="text"
                  value={newCustPhone}
                  onChange={e => setNewCustPhone(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs focus:outline-hidden focus:border-emerald-500"
                  placeholder="+255 7XX XXX XXX"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuickCustomerModal(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-xs font-medium rounded"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleQuickAddCustomer}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded"
                >
                  Save & Select
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top POS Header Bar */}
      <div className="bg-slate-900 text-white p-4 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm border border-slate-800">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-emerald-400" />
            {t.posTitle}
          </h2>
          <p className="text-2xs text-slate-400">
            {t.barcodeShortcutHint}
          </p>
        </div>

        {/* Customer Selector */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <UserIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <select
              value={selectedCustomerId}
              onChange={e => setSelectedCustomerId(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white focus:outline-hidden focus:border-emerald-500"
            >
              <option value="">-- {t.customerOptional} --</option>
              {customers.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone}) {c.creditBalance > 0 ? `- Debt: ${formatTZS(c.creditBalance)}` : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={() => setShowQuickCustomerModal(true)}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-medium rounded-lg border border-slate-700 transition"
            title="Register new patient / customer"
          >
            + Patient
          </button>
        </div>
      </div>

      {/* Messages */}
      {errorMessage && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage('')} className="text-rose-500 hover:text-rose-700 font-bold">×</button>
        </div>
      )}

      {successMessage && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage('')} className="text-emerald-500 hover:text-emerald-700 font-bold">×</button>
        </div>
      )}

      {/* POS Grid: Search (Left) & Cart / Payment (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN: Search & Medicine Results */}
        <div className="lg:col-span-7 space-y-3">
          {/* Live Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={t.barcodeSearchPlaceholder}
              className="w-full pl-9 pr-12 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-800 shadow-2xs focus:outline-hidden focus:border-emerald-500"
              autoFocus
            />
            <div className="absolute right-3 top-2.5 flex items-center gap-1">
              <Barcode className="w-5 h-5 text-slate-400" />
            </div>
          </div>

          {/* Search Results List */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden min-h-[380px]">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 text-2xs font-bold text-slate-500 uppercase tracking-wider flex justify-between items-center">
              <span>Matching Medicines ({filteredMedicines.length})</span>
              <span>FEFO Stock Availability</span>
            </div>

            {searchQuery.trim() === '' ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                <Barcode className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                Type a medicine name or scan barcode to search inventory.
              </div>
            ) : filteredMedicines.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                No medicines found matching "{searchQuery}".
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
                {filteredMedicines.map(med => {
                  const stats = getMedicineStockStats(med, batches);
                  const isOut = stats.totalStock <= 0;
                  const earliestBatch = stats.earliestValidBatch;

                  return (
                    <div
                      key={med.id}
                      onClick={() => !isOut && addToCart(med)}
                      className={`p-3.5 flex items-center justify-between transition cursor-pointer ${
                        isOut ? 'opacity-50 bg-slate-50 cursor-not-allowed' : 'hover:bg-emerald-50/50'
                      }`}
                    >
                      <div className="flex-1 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{med.name}</span>
                          <span className="px-1.5 py-0.2 rounded text-2xs font-semibold bg-slate-100 text-slate-600">
                            {med.strength}
                          </span>
                          {med.prescriptionRequired && (
                            <span className="px-1 py-0.2 rounded text-3xs font-bold bg-rose-100 text-rose-700">
                              Rx
                            </span>
                          )}
                        </div>
                        <div className="text-2xs text-slate-500 mt-0.5">
                          {med.genericName} &bull; {med.dosageForm} ({med.unit}) &bull; Shelf: {med.storageLocation || 'A1'}
                        </div>
                        {earliestBatch && (
                          <div className="text-3xs text-emerald-700 font-medium mt-1 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            FEFO Batch #{earliestBatch.batchNumber} (Expires: {earliestBatch.expiryDate})
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold text-slate-900">
                          {earliestBatch ? formatTZS(earliestBatch.sellingPrice) : 'TZS 0'}
                        </div>
                        <div className="text-2xs mt-0.5">
                          {isOut ? (
                            <span className="text-rose-600 font-bold">Out of Stock</span>
                          ) : (
                            <span className={`font-semibold ${stats.isLowStock ? 'text-amber-600' : 'text-slate-600'}`}>
                              {stats.totalStock} {med.unit} available
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Current Prescription / Cart & Checkout */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 flex flex-col min-h-[500px]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-emerald-600" />
                {t.cartTitle} ({cart.length})
              </h3>
              {cart.length > 0 && (
                <button
                  onClick={() => setCart([])}
                  className="text-2xs text-rose-600 hover:text-rose-800 font-medium"
                >
                  Clear All
                </button>
              )}
            </div>

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto py-2 space-y-2 max-h-[240px]">
              {cart.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  {t.cartEmpty}
                </div>
              ) : (
                cart.map((item, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-semibold text-slate-900">{item.medicine.name}</div>
                        <div className="text-2xs text-slate-500">
                          {item.medicine.strength} &bull; {formatTZS(item.unitPrice)} / {item.medicine.unit}
                        </div>
                      </div>
                      <div className="font-bold text-slate-900 text-sm">
                        {formatTZS(item.quantity * item.unitPrice)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-200/60">
                      {/* Qty Controls */}
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => updateQuantity(idx, item.quantity - 1)}
                          className="p-1 rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={e => updateQuantity(idx, Math.max(1, Number(e.target.value) || 1))}
                          className="w-12 text-center py-0.5 bg-white border border-slate-200 rounded font-bold text-xs"
                          min="1"
                        />
                        <button
                          onClick={() => updateQuantity(idx, item.quantity + 1)}
                          className="p-1 rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        onClick={() => removeFromCart(idx)}
                        className="text-rose-500 hover:text-rose-700 p-1"
                        title="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Payment Controls Section */}
            <div className="pt-3 border-t border-slate-200 space-y-3">
              {/* Totals Breakdown */}
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal:</span>
                  <span>{formatTZS(subtotal)}</span>
                </div>
                {totalDiscount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Discount:</span>
                    <span>-{formatTZS(totalDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1 border-t border-slate-100">
                  <span>Grand Total:</span>
                  <span className="text-emerald-700">{formatTZS(grandTotal)}</span>
                </div>
              </div>

              {/* Payment Method Selector */}
              <div className="grid grid-cols-4 gap-1.5 text-2xs font-semibold">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`py-2 rounded-lg border text-center transition ${
                    paymentMethod === 'cash'
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Cash
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('mobile_money')}
                  className={`py-2 rounded-lg border text-center transition ${
                    paymentMethod === 'mobile_money'
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Mobile Money
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('bank_card')}
                  className={`py-2 rounded-lg border text-center transition ${
                    paymentMethod === 'bank_card'
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Bank / Card
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('credit')}
                  className={`py-2 rounded-lg border text-center transition ${
                    paymentMethod === 'credit'
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Credit
                </button>
              </div>

              {/* Dynamic Payment Method Inputs */}
              {paymentMethod === 'cash' && (
                <div className="space-y-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">Cash Received:</span>
                    <input
                      type="number"
                      value={amountReceived}
                      onChange={e => setAmountReceived(e.target.value)}
                      placeholder={grandTotal.toString()}
                      className="w-32 px-2 py-1 bg-white border border-slate-300 rounded text-right font-bold text-xs"
                    />
                  </div>
                  {/* Quick cash denomination buttons (TZS) */}
                  <div className="flex gap-1 justify-end">
                    {[5000, 10000, 20000, 50000].map(amt => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setAmountReceived(amt.toString())}
                        className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-3xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        {formatTZS(amt, false)}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 pt-1 border-t border-slate-200">
                    <span>Change Due:</span>
                    <span className="text-blue-700">{formatTZS(changeDue)}</span>
                  </div>
                </div>
              )}

              {paymentMethod === 'mobile_money' && (
                <div className="space-y-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
                  <div className="grid grid-cols-4 gap-1">
                    {(['M-Pesa', 'Tigo Pesa', 'Airtel Money', 'HaloPesa'] as MobileMoneyProvider[]).map(provider => (
                      <button
                        key={provider}
                        type="button"
                        onClick={() => setMobileProvider(provider)}
                        className={`py-1 rounded text-3xs font-bold border ${
                          mobileProvider === provider
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {provider}
                      </button>
                    ))}
                  </div>
                  <div>
                    <input
                      type="text"
                      value={mobileRef}
                      onChange={e => setMobileRef(e.target.value)}
                      placeholder="Transaction Ref ID (e.g. M-Pesa Code)"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Complete Sale Button */}
              <button
                onClick={handleCompleteSale}
                disabled={cart.length === 0}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
              >
                <span>{t.completeSale}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
