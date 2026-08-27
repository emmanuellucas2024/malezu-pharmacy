import React, { useState, useMemo } from 'react';
import { 
  Layers, 
  Plus, 
  Search, 
  Filter, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  Sliders, 
  X, 
  Save,
  Pill,
  Building,
  Calendar
} from 'lucide-react';
import { PharmacyDatabase, Batch, UserRole } from '../../types';
import { dbService } from '../../services/db';
import { formatTZS, formatDateOnly, generateBatchId } from '../../utils/finance';
import { getDaysUntilExpiry, getExpiryCategory } from '../../utils/fefo';
import { translations, Language } from '../../i18n/translations';
import { EmptyState } from '../common/EmptyState';

interface BatchesViewProps {
  db: PharmacyDatabase;
  currentLang: Language;
  userRole?: UserRole;
  initialMedicineFilter?: string;
}

export const BatchesView: React.FC<BatchesViewProps> = ({
  db,
  currentLang,
  userRole,
  initialMedicineFilter
}) => {
  const t = translations[currentLang];
  const [search, setSearch] = useState<string>('');
  const [selectedMedicineId, setSelectedMedicineId] = useState<string>(initialMedicineFilter || 'all');
  const [expiryFilter, setExpiryFilter] = useState<string>('all');

  // Modals
  const [isAddBatchOpen, setIsAddBatchOpen] = useState<boolean>(false);
  const [isAdjustOpen, setIsAdjustOpen] = useState<boolean>(false);
  const [targetAdjustBatch, setTargetAdjustBatch] = useState<Batch | null>(null);
  const [adjustQuantity, setAdjustQuantity] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState<string>('');

  // Add Batch Form
  const [newBatchForm, setNewBatchForm] = useState({
    medicineId: '',
    batchNumber: '',
    purchasePrice: 0,
    sellingPrice: 0,
    quantity: 10,
    expiryDate: '',
    supplierId: '',
    invoiceNumber: ''
  });

  const medicines = db.medicines || [];
  const batches = db.batches || [];
  const suppliers = db.suppliers || [];

  // Filter & FEFO sort batches
  const filteredBatches = useMemo(() => {
    return batches
      .filter(b => {
        if (selectedMedicineId !== 'all' && b.medicineId !== selectedMedicineId) return false;
        
        const days = getDaysUntilExpiry(b.expiryDate);
        if (expiryFilter === 'expired' && days > 0) return false;
        if (expiryFilter === '30' && (days <= 0 || days > 30)) return false;
        if (expiryFilter === '60' && (days <= 0 || days > 60)) return false;
        if (expiryFilter === '90' && (days <= 0 || days > 90)) return false;
        if (expiryFilter === 'safe' && days <= 90) return false;

        if (!search.trim()) return true;
        const q = search.toLowerCase().trim();
        const med = medicines.find(m => m.id === b.medicineId);
        const medName = med ? med.name.toLowerCase() : (b.medicineName || '').toLowerCase();
        return (
          b.batchNumber.toLowerCase().includes(q) ||
          medName.includes(q) ||
          (b.invoiceNumber && b.invoiceNumber.toLowerCase().includes(q))
        );
      })
      // FEFO Sort: Earliest expiry date first
      .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
  }, [batches, medicines, selectedMedicineId, expiryFilter, search]);

  const openAdjustModal = (batch: Batch) => {
    setTargetAdjustBatch(batch);
    setAdjustQuantity(batch.currentQuantity);
    setAdjustReason('Physical stock audit count');
    setIsAdjustOpen(true);
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetAdjustBatch) return;
    if (!adjustReason.trim()) {
      alert('Please provide a valid reason for stock adjustment.');
      return;
    }
    dbService.adjustStock(targetAdjustBatch.id, adjustQuantity, adjustReason.trim());
    setIsAdjustOpen(false);
  };

  const handleAddBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBatchForm.medicineId || !newBatchForm.batchNumber || !newBatchForm.expiryDate) {
      alert('Medicine, Batch Number and Expiry Date are required.');
      return;
    }

    const med = medicines.find(m => m.id === newBatchForm.medicineId);
    const sup = suppliers.find(s => s.id === newBatchForm.supplierId);

    dbService.addBatch({
      medicineId: newBatchForm.medicineId,
      medicineName: med ? med.name : 'Medicine',
      batchNumber: newBatchForm.batchNumber.trim().toUpperCase(),
      purchasePrice: Number(newBatchForm.purchasePrice) || 0,
      sellingPrice: Number(newBatchForm.sellingPrice) || 0,
      initialQuantity: Number(newBatchForm.quantity) || 0,
      currentQuantity: Number(newBatchForm.quantity) || 0,
      expiryDate: newBatchForm.expiryDate,
      supplierId: sup ? sup.id : undefined,
      supplierName: sup ? sup.name : undefined,
      purchaseDate: new Date().toISOString().slice(0, 10),
      invoiceNumber: newBatchForm.invoiceNumber,
      status: 'active'
    });

    setIsAddBatchOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-emerald-600" />
            {t.navBatches}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            FEFO (First Expiry, First Out) batch tracking with automated expiry alerts.
          </p>
        </div>
        {userRole === 'admin' && medicines.length > 0 && (
          <button
            onClick={() => {
              setNewBatchForm({
                medicineId: medicines[0].id,
                batchNumber: `B${Date.now().toString().slice(-6)}`,
                purchasePrice: 0,
                sellingPrice: 0,
                quantity: 50,
                expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10),
                supplierId: suppliers.length > 0 ? suppliers[0].id : '',
                invoiceNumber: `INV-${Date.now().toString().slice(-4)}`
              });
              setIsAddBatchOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addBatch}</span>
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by batch #, medicine name, or invoice..."
            className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={selectedMedicineId}
            onChange={e => setSelectedMedicineId(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
          >
            <option value="all">All Medicines ({medicines.length})</option>
            {medicines.map(m => (
              <option key={m.id} value={m.id}>{m.name} ({m.strength})</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            value={expiryFilter}
            onChange={e => setExpiryFilter(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
          >
            <option value="all">All Expiry Statuses</option>
            <option value="90">Expiring &lt; 90 Days</option>
            <option value="60">Expiring &lt; 60 Days</option>
            <option value="30">Expiring &lt; 30 Days</option>
            <option value="expired">Expired Batches</option>
            <option value="safe">Safe Horizon (&gt;90d)</option>
          </select>
        </div>
      </div>

      {/* Batches Table */}
      {filteredBatches.length === 0 ? (
        <EmptyState
          title={batches.length === 0 ? "No active batches in inventory" : "No batches matching filter"}
          description={batches.length === 0 ? "Batches are created when receiving stock from suppliers via Purchases or adding a batch manually." : "Try adjusting your search criteria."}
          actionText={userRole === 'admin' && medicines.length > 0 ? t.addBatch : undefined}
          onAction={() => setIsAddBatchOpen(true)}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">FEFO Priority</th>
                  <th className="px-4 py-3">Medicine Formulation</th>
                  <th className="px-4 py-3">Batch Number</th>
                  <th className="px-4 py-3">Expiry Date & Status</th>
                  <th className="px-4 py-3 text-right">Cost Price</th>
                  <th className="px-4 py-3 text-right">Selling Price</th>
                  <th className="px-4 py-3 text-center">Remaining Stock</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBatches.map((batch, index) => {
                  const med = medicines.find(m => m.id === batch.medicineId);
                  const daysLeft = getDaysUntilExpiry(batch.expiryDate);
                  const isExpired = daysLeft <= 0;
                  const isUrgent = daysLeft <= 30 && daysLeft > 0;
                  const isWarning = daysLeft <= 90 && daysLeft > 30;

                  return (
                    <tr key={batch.id} className="hover:bg-slate-50/60 transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className={`w-5 h-5 rounded-full font-bold flex items-center justify-center text-3xs ${
                            index === 0 && !isExpired ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}>
                            #{index + 1}
                          </span>
                          {index === 0 && !isExpired && (
                            <span className="text-3xs font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                              Next to Sell
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{med ? med.name : (batch.medicineName || 'Medicine')}</div>
                        <div className="text-2xs text-slate-500">
                          {med ? `${med.strength} • ${med.dosageForm}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-800">
                        {batch.batchNumber}
                        {batch.invoiceNumber && (
                          <div className="text-3xs font-normal text-slate-400 font-sans">
                            Inv: {batch.invoiceNumber}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800">{batch.expiryDate}</div>
                        <div className="mt-0.5">
                          {isExpired ? (
                            <span className="px-1.5 py-0.5 bg-rose-100 text-rose-800 rounded text-3xs font-bold">
                              EXPIRED ({Math.abs(daysLeft)}d ago)
                            </span>
                          ) : isUrgent ? (
                            <span className="px-1.5 py-0.5 bg-rose-100 text-rose-800 rounded text-3xs font-bold">
                              Expires in {daysLeft} days!
                            </span>
                          ) : isWarning ? (
                            <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded text-3xs font-bold">
                              Expires in {daysLeft} days
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded text-3xs font-semibold">
                              Safe ({daysLeft} days left)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600 font-medium">
                        {formatTZS(batch.purchasePrice)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-900 font-bold">
                        {formatTZS(batch.sellingPrice)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-bold text-sm ${batch.currentQuantity <= 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                          {batch.currentQuantity}
                        </span>
                        <div className="text-3xs text-slate-400">
                          of {batch.initialQuantity} initial
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {userRole === 'admin' && (
                          <button
                            onClick={() => openAdjustModal(batch)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-2xs font-semibold inline-flex items-center gap-1 transition"
                            title="Adjust batch stock"
                          >
                            <Sliders className="w-3 h-3" />
                            <span>Adjust</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {isAdjustOpen && targetAdjustBatch && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-400" />
                Stock Adjustment — Batch #{targetAdjustBatch.batchNumber}
              </h3>
              <button onClick={() => setIsAdjustOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdjustSubmit} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="font-bold text-slate-900">{targetAdjustBatch.medicineName}</div>
                <div className="text-2xs text-slate-500">
                  Current Count: <span className="font-bold text-slate-800">{targetAdjustBatch.currentQuantity}</span> units
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Verified Quantity *</label>
                <input
                  type="number"
                  value={adjustQuantity}
                  onChange={e => setAdjustQuantity(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold"
                  min="0"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reason for Adjustment *</label>
                <textarea
                  rows={2}
                  value={adjustReason}
                  onChange={e => setAdjustReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  placeholder="e.g. Physical inventory audit count, Damaged bottle write-off, Breakage..."
                  required
                />
              </div>

              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-2xs text-amber-900">
                This modification is permanently recorded in the Immutable Audit Trail & Stock Movement Log.
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdjustOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-xs"
                >
                  Confirm Stock Change
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add New Batch Modal */}
      {isAddBatchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                {t.addBatch}
              </h3>
              <button onClick={() => setIsAddBatchOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddBatchSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Medicine *</label>
                <select
                  value={newBatchForm.medicineId}
                  onChange={e => setNewBatchForm({ ...newBatchForm, medicineId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  required
                >
                  {medicines.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.strength})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batch Number *</label>
                  <input
                    type="text"
                    value={newBatchForm.batchNumber}
                    onChange={e => setNewBatchForm({ ...newBatchForm, batchNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold"
                    placeholder="e.g. BT-9022"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expiry Date (YYYY-MM-DD) *</label>
                  <input
                    type="date"
                    value={newBatchForm.expiryDate}
                    onChange={e => setNewBatchForm({ ...newBatchForm, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quantity *</label>
                  <input
                    type="number"
                    value={newBatchForm.quantity}
                    onChange={e => setNewBatchForm({ ...newBatchForm, quantity: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold"
                    min="1"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Purchase Cost (TZS)</label>
                  <input
                    type="number"
                    value={newBatchForm.purchasePrice}
                    onChange={e => setNewBatchForm({ ...newBatchForm, purchasePrice: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold"
                    min="0"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Selling Price (TZS) *</label>
                  <input
                    type="number"
                    value={newBatchForm.sellingPrice}
                    onChange={e => setNewBatchForm({ ...newBatchForm, sellingPrice: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold text-emerald-700"
                    min="0"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Supplier (Optional)</label>
                  <select
                    value={newBatchForm.supplierId}
                    onChange={e => setNewBatchForm({ ...newBatchForm, supplierId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="">-- None / Direct --</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({s.company})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Supplier Invoice #</label>
                  <input
                    type="text"
                    value={newBatchForm.invoiceNumber}
                    onChange={e => setNewBatchForm({ ...newBatchForm, invoiceNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    placeholder="e.g. INV-2026-081"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddBatchOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-xs"
                >
                  Create Batch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
