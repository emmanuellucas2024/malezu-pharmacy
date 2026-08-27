import React, { useState } from 'react';
import { 
  Truck, 
  Plus, 
  Trash2, 
  Save, 
  Calendar, 
  DollarSign, 
  Building, 
  Package, 
  CheckCircle2, 
  X, 
  Eye,
  FileText
} from 'lucide-react';
import { PharmacyDatabase, Purchase, Supplier, Medicine, UserRole } from '../../types';
import { dbService } from '../../services/db';
import { formatTZS, formatDateOnly, formatDateTime, generateInvoiceNumber } from '../../utils/finance';
import { translations, Language } from '../../i18n/translations';
import { EmptyState } from '../common/EmptyState';

interface PurchasesViewProps {
  db: PharmacyDatabase;
  currentLang: Language;
  userRole?: UserRole;
}

interface PurchaseLineItem {
  medicineId: string;
  medicineName: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  purchasePrice: number;
  sellingPrice: number;
}

export const PurchasesView: React.FC<PurchasesViewProps> = ({ db, currentLang, userRole }) => {
  const t = translations[currentLang];
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [selectedPurchaseDetails, setSelectedPurchaseDetails] = useState<Purchase | null>(null);

  // Form State
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [supplierId, setSupplierId] = useState<string>('');
  const [purchaseDate, setPurchaseDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'partial' | 'unpaid'>('paid');
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  
  const [lineItems, setLineItems] = useState<PurchaseLineItem[]>([]);

  const medicines = db.medicines || [];
  const suppliers = db.suppliers || [];
  const purchases = db.purchases || [];

  const openReceiveModal = () => {
    setInvoiceNumber(`SUP-INV-${Date.now().toString().slice(-5)}`);
    setSupplierId(suppliers.length > 0 ? suppliers[0].id : '');
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setPaymentStatus('paid');
    setAmountPaid(0);
    setNotes('');

    if (medicines.length > 0) {
      setLineItems([
        {
          medicineId: medicines[0].id,
          medicineName: medicines[0].name,
          batchNumber: `B-${Date.now().toString().slice(-5)}`,
          expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10),
          quantity: 20,
          purchasePrice: 1500,
          sellingPrice: 2500
        }
      ]);
    } else {
      setLineItems([]);
    }

    setIsModalOpen(true);
  };

  const addLineItem = () => {
    if (medicines.length === 0) return;
    setLineItems([
      ...lineItems,
      {
        medicineId: medicines[0].id,
        medicineName: medicines[0].name,
        batchNumber: `B-${Date.now().toString().slice(-5)}`,
        expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10),
        quantity: 10,
        purchasePrice: 1000,
        sellingPrice: 1500
      }
    ]);
  };

  const removeLineItem = (index: number) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const updateLineItem = (index: number, field: keyof PurchaseLineItem, value: any) => {
    const updated = [...lineItems];
    if (field === 'medicineId') {
      const med = medicines.find(m => m.id === value);
      updated[index].medicineId = value;
      updated[index].medicineName = med ? med.name : '';
    } else {
      (updated[index] as any)[field] = value;
    }
    setLineItems(updated);
  };

  const totalCost = lineItems.reduce((acc, it) => acc + (it.quantity * it.purchasePrice), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (lineItems.length === 0) {
      alert('Please add at least one medicine item.');
      return;
    }

    const supplierObj = suppliers.find(s => s.id === supplierId);
    const paidVal = paymentStatus === 'paid' ? totalCost : paymentStatus === 'unpaid' ? 0 : amountPaid;

    const res = dbService.recordPurchase({
      invoiceNumber: invoiceNumber.trim() || `INV-${Date.now()}`,
      supplierId,
      supplierName: supplierObj ? supplierObj.name : 'Direct Supplier',
      purchaseDate,
      paymentStatus,
      amountPaid: paidVal,
      notes,
      items: lineItems
    });

    if (res.success) {
      setIsModalOpen(false);
    } else {
      alert(res.error || 'Failed to record purchase.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Truck className="w-5 h-5 text-emerald-600" />
            {t.purchasesTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Receive stock from pharmaceutical suppliers, create batches, and track payable balances.
          </p>
        </div>
        {userRole === 'admin' && (
          <button
            onClick={openReceiveModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>{t.receiveStock}</span>
          </button>
        )}
      </div>

      {/* Purchases List */}
      {purchases.length === 0 ? (
        <EmptyState
          title="No purchases recorded yet"
          description="When you receive new stock or supplier deliveries for Malezu Nkwavi Pharmacy, record them here to update inventory."
          actionText={userRole === 'admin' ? t.receiveStock : undefined}
          onAction={openReceiveModal}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Invoice / Delivery #</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Purchase Date</th>
                  <th className="px-4 py-3 text-center">Items Received</th>
                  <th className="px-4 py-3 text-right">Total Invoice Cost</th>
                  <th className="px-4 py-3 text-center">Payment Status</th>
                  <th className="px-4 py-3 text-right">Balance Due</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50/60 transition">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">{p.invoiceNumber}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{p.supplierName}</td>
                    <td className="px-4 py-3 text-slate-500">{p.purchaseDate}</td>
                    <td className="px-4 py-3 text-center font-bold text-slate-700">{p.items.length}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">{formatTZS(p.totalCost)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-2xs font-semibold uppercase ${
                        p.paymentStatus === 'paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.paymentStatus === 'partial'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {p.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-rose-600">
                      {formatTZS(p.balanceDue)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelectedPurchaseDetails(p)}
                        className="p-1 text-slate-500 hover:text-emerald-600 rounded transition"
                        title="View Line Items"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Receive Stock Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-400" />
                {t.receiveStock}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-xs flex-1">
              {/* Supplier & Invoice Header Details */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Supplier *</label>
                  <select
                    value={supplierId}
                    onChange={e => setSupplierId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                    required
                  >
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({s.company})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Supplier Invoice / Ref # *</label>
                  <input
                    type="text"
                    value={invoiceNumber}
                    onChange={e => setInvoiceNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold"
                    placeholder="INV-00123"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Purchase Date *</label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={e => setPurchaseDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Status</label>
                  <select
                    value={paymentStatus}
                    onChange={e => setPaymentStatus(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold"
                  >
                    <option value="paid">Paid in Full</option>
                    <option value="partial">Partially Paid</option>
                    <option value="unpaid">Unpaid (Credit from Supplier)</option>
                  </select>
                </div>
              </div>

              {/* Line Items Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-sm">Medicines & Batches to Receive</h4>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-semibold hover:bg-slate-700 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                {lineItems.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                    No medicine line items added. Click "+ Add Item" above.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {lineItems.map((item, idx) => (
                      <div key={idx} className="p-3 bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-3">
                          <label className="block text-3xs font-bold text-slate-400 mb-0.5">Medicine</label>
                          <select
                            value={item.medicineId}
                            onChange={e => updateLineItem(idx, 'medicineId', e.target.value)}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                          >
                            {medicines.map(m => (
                              <option key={m.id} value={m.id}>{m.name} ({m.strength})</option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-3xs font-bold text-slate-400 mb-0.5">Batch #</label>
                          <input
                            type="text"
                            value={item.batchNumber}
                            onChange={e => updateLineItem(idx, 'batchNumber', e.target.value)}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-mono font-bold"
                            required
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-3xs font-bold text-slate-400 mb-0.5">Expiry Date</label>
                          <input
                            type="date"
                            value={item.expiryDate}
                            onChange={e => updateLineItem(idx, 'expiryDate', e.target.value)}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                            required
                          />
                        </div>

                        <div className="sm:col-span-1">
                          <label className="block text-3xs font-bold text-slate-400 mb-0.5">Qty</label>
                          <input
                            type="number"
                            value={item.quantity}
                            onChange={e => updateLineItem(idx, 'quantity', Number(e.target.value) || 1)}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-bold text-center"
                            min="1"
                            required
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-3xs font-bold text-slate-400 mb-0.5">Cost Price (TZS)</label>
                          <input
                            type="number"
                            value={item.purchasePrice}
                            onChange={e => updateLineItem(idx, 'purchasePrice', Number(e.target.value) || 0)}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-bold"
                            min="0"
                            required
                          />
                        </div>

                        <div className="sm:col-span-1">
                          <label className="block text-3xs font-bold text-slate-400 mb-0.5">Selling Price</label>
                          <input
                            type="number"
                            value={item.sellingPrice}
                            onChange={e => updateLineItem(idx, 'sellingPrice', Number(e.target.value) || 0)}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-bold text-emerald-700"
                            min="0"
                            required
                          />
                        </div>

                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => removeLineItem(idx)}
                            className="p-1.5 text-rose-500 hover:text-rose-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Summary and Financials */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 bg-slate-900 text-white rounded-xl gap-3">
                <div>
                  <div className="text-2xs text-slate-400">Total Purchase Invoice Value:</div>
                  <div className="text-xl font-bold text-emerald-400">{formatTZS(totalCost)}</div>
                </div>

                {paymentStatus === 'partial' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-300">Amount Paid:</span>
                    <input
                      type="number"
                      value={amountPaid}
                      onChange={e => setAmountPaid(Number(e.target.value) || 0)}
                      className="w-32 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-white font-bold"
                    />
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    Save & Increase Stock
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Purchase Details Modal */}
      {selectedPurchaseDetails && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-bold text-sm text-slate-900">
                Invoice Details: {selectedPurchaseDetails.invoiceNumber}
              </h3>
              <button onClick={() => setSelectedPurchaseDetails(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1 text-slate-600">
              <div>Supplier: <span className="font-semibold text-slate-900">{selectedPurchaseDetails.supplierName}</span></div>
              <div>Date: <span className="font-semibold">{selectedPurchaseDetails.purchaseDate}</span></div>
              <div>Received By: <span className="font-semibold">{selectedPurchaseDetails.receivedByUserName}</span></div>
            </div>
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-left text-2xs">
                <thead className="bg-slate-50 font-bold border-b">
                  <tr>
                    <th className="p-2">Medicine</th>
                    <th className="p-2">Batch</th>
                    <th className="p-2 text-center">Qty</th>
                    <th className="p-2 text-right">Cost</th>
                    <th className="p-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {selectedPurchaseDetails.items.map(it => (
                    <tr key={it.id}>
                      <td className="p-2 font-semibold">{it.medicineName}</td>
                      <td className="p-2 font-mono">{it.batchNumber}</td>
                      <td className="p-2 text-center font-bold">{it.quantity}</td>
                      <td className="p-2 text-right">{formatTZS(it.purchasePrice, false)}</td>
                      <td className="p-2 text-right font-bold">{formatTZS(it.totalCost, false)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-between font-bold text-sm text-slate-900 pt-2 border-t">
              <span>Total Invoice Value:</span>
              <span className="text-emerald-700">{formatTZS(selectedPurchaseDetails.totalCost)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
