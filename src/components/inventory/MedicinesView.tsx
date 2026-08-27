import React, { useState, useMemo } from 'react';
import { 
  Pill, 
  Plus, 
  Search, 
  Filter, 
  Edit3, 
  Layers, 
  AlertTriangle, 
  Barcode, 
  X, 
  Save, 
  CheckCircle2, 
  Archive,
  Download
} from 'lucide-react';
import { PharmacyDatabase, Medicine, Batch, UserRole } from '../../types';
import { dbService } from '../../services/db';
import { formatTZS, generateMedicineId } from '../../utils/finance';
import { getMedicineStockStats } from '../../utils/fefo';
import { translations, Language } from '../../i18n/translations';
import { EmptyState } from '../common/EmptyState';

interface MedicinesViewProps {
  db: PharmacyDatabase;
  currentLang: Language;
  userRole?: UserRole;
  onViewBatchesForMed?: (medId: string) => void;
}

const DOSAGE_FORMS = [
  'Tablets',
  'Capsules',
  'Syrup / Suspension',
  'Injection (Vial/Ampoule)',
  'Ointment / Cream / Gel',
  'Eye / Ear Drops',
  'Inhaler / Respules',
  'Suppositories',
  'Infusion (IV Drip)',
  'Powder / Granules',
  'Medical Device / Consumable',
  'Other'
];

const PACKAGING_UNITS = [
  'Strip',
  'Bottle',
  'Box',
  'Vial',
  'Ampoule',
  'Tube',
  'Piece',
  'Sachet',
  'Blister Pack',
  'Pack of 100'
];

const CATEGORIES = [
  'Antibiotics & Antifungals',
  'Analgesics & Pain Relievers',
  'Cardiovascular & Hypertension',
  'Antidiabetics & Endocrine',
  'Respiratory & Antihistamines',
  'Gastrointestinal & Antacids',
  'Vitamins & Mineral Supplements',
  'Dermatological & Topicals',
  'Maternal & Child Health',
  'Antimalarials',
  'Ophthalmic & ENT',
  'First Aid & Surgical Supplies',
  'General OTC'
];

export const MedicinesView: React.FC<MedicinesViewProps> = ({
  db,
  currentLang,
  userRole,
  onViewBatchesForMed
}) => {
  const t = translations[currentLang];
  const [search, setSearch] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dosageFilter, setDosageFilter] = useState<string>('all');
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingMed, setEditingMed] = useState<Medicine | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    productCode: '',
    name: '',
    genericName: '',
    brandName: '',
    category: CATEGORIES[0],
    dosageForm: DOSAGE_FORMS[0],
    strength: '',
    unit: PACKAGING_UNITS[0],
    barcode: '',
    prescriptionRequired: false,
    storageLocation: 'Shelf A-1',
    minStockLevel: 10,
    description: ''
  });

  const medicines = db.medicines || [];
  const batches = db.batches || [];

  const filteredMedicines = useMemo(() => {
    return medicines.filter(m => {
      if (m.status === 'archived') return false;
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (dosageFilter !== 'all' && m.dosageForm !== dosageFilter) return false;

      if (!search.trim()) return true;
      const q = search.toLowerCase().trim();
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        (m.brandName && m.brandName.toLowerCase().includes(q)) ||
        (m.barcode && m.barcode.includes(q)) ||
        m.productCode.toLowerCase().includes(q)
      );
    });
  }, [medicines, search, categoryFilter, dosageFilter]);

  const openAddModal = () => {
    setEditingMed(null);
    const codeNum = String(medicines.length + 1).padStart(4, '0');
    setFormData({
      productCode: `MED-${codeNum}`,
      name: '',
      genericName: '',
      brandName: '',
      category: CATEGORIES[0],
      dosageForm: DOSAGE_FORMS[0],
      strength: '500mg',
      unit: PACKAGING_UNITS[0],
      barcode: `616${Date.now().toString().slice(-9)}`,
      prescriptionRequired: false,
      storageLocation: 'Shelf A-1',
      minStockLevel: 10,
      description: ''
    });
    setIsModalOpen(true);
  };

  const openEditModal = (med: Medicine) => {
    setEditingMed(med);
    setFormData({
      productCode: med.productCode,
      name: med.name,
      genericName: med.genericName,
      brandName: med.brandName || '',
      category: med.category || CATEGORIES[0],
      dosageForm: med.dosageForm || DOSAGE_FORMS[0],
      strength: med.strength || '',
      unit: med.unit || PACKAGING_UNITS[0],
      barcode: med.barcode || '',
      prescriptionRequired: !!med.prescriptionRequired,
      storageLocation: med.storageLocation || 'Shelf A-1',
      minStockLevel: med.minStockLevel || 10,
      description: med.description || ''
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.genericName.trim()) {
      alert('Trade Name and Generic Name are required.');
      return;
    }

    if (editingMed) {
      dbService.updateMedicine(editingMed.id, formData);
    } else {
      dbService.addMedicine({
        ...formData,
        status: 'active'
      });
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Pill className="w-5 h-5 text-emerald-600" />
            {t.medicineCatalog}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Total {medicines.length} registered pharmaceutical formulations.
          </p>
        </div>
        {userRole === 'admin' && (
          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addMedicine}</span>
          </button>
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by trade name, generic ingredient, SKU or barcode..."
            className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
          />
        </div>
        <div className="sm:col-span-3">
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
          >
            <option value="all">All Categories ({CATEGORIES.length})</option>
            {CATEGORIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            value={dosageFilter}
            onChange={e => setDosageFilter(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
          >
            <option value="all">All Dosage Forms</option>
            {DOSAGE_FORMS.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Medicines Table */}
      {filteredMedicines.length === 0 ? (
        <EmptyState
          title={medicines.length === 0 ? t.noDataYet : "No matching medicines found"}
          description={medicines.length === 0 ? "Begin by registering the real medicines in Malezu Nkwavi Pharmacy." : "Try adjusting your search query or category filters."}
          actionText={userRole === 'admin' && medicines.length === 0 ? t.addMedicine : undefined}
          onAction={openAddModal}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Code / Barcode</th>
                  <th className="px-4 py-3">Medicine & Strength</th>
                  <th className="px-4 py-3">Generic (Active Ingredient)</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3 text-center">Available Stock</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMedicines.map(med => {
                  const stats = getMedicineStockStats(med, batches);
                  return (
                    <tr key={med.id} className="hover:bg-slate-50/60 transition">
                      <td className="px-4 py-3 text-slate-500 font-mono text-2xs">
                        <div className="font-bold text-slate-700">{med.productCode}</div>
                        {med.barcode && <div>{med.barcode}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          {med.name}
                          {med.prescriptionRequired && (
                            <span className="px-1 py-0.2 bg-rose-100 text-rose-700 rounded text-3xs font-bold">Rx</span>
                          )}
                        </div>
                        <div className="text-2xs text-slate-500">
                          {med.strength} &bull; {med.dosageForm} ({med.unit})
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 font-medium">
                        {med.genericName}
                        {med.brandName && <div className="text-2xs text-slate-400">Brand: {med.brandName}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{med.category}</td>
                      <td className="px-4 py-3 text-slate-500 text-2xs">{med.storageLocation || '-'}</td>
                      <td className="px-4 py-3 text-center">
                        <div className={`font-bold ${stats.isOutOfStock ? 'text-rose-600' : stats.isLowStock ? 'text-amber-600' : 'text-emerald-700'}`}>
                          {stats.totalStock} {med.unit}
                        </div>
                        <div className="text-3xs text-slate-400">
                          Min: {med.minStockLevel} &bull; {stats.activeBatchesCount} batch(es)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        {userRole === 'admin' && (
                          <button
                            onClick={() => openEditModal(med)}
                            className="p-1 text-slate-500 hover:text-emerald-600 rounded transition"
                            title="Edit Medicine"
                          >
                            <Edit3 className="w-4 h-4" />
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

      {/* Add / Edit Medicine Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Pill className="w-4 h-4 text-emerald-400" />
                {editingMed ? t.editMedicine : t.addMedicine}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Trade / Medicine Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    placeholder="e.g. Panadol Extra / Amoxil"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Generic Name (Active Ingredient) *</label>
                  <input
                    type="text"
                    value={formData.genericName}
                    onChange={e => setFormData({ ...formData, genericName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    placeholder="e.g. Paracetamol + Caffeine / Amoxicillin"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Strength</label>
                  <input
                    type="text"
                    value={formData.strength}
                    onChange={e => setFormData({ ...formData, strength: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    placeholder="e.g. 500mg, 250mg/5ml"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Dosage Form</label>
                  <select
                    value={formData.dosageForm}
                    onChange={e => setFormData({ ...formData, dosageForm: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  >
                    {DOSAGE_FORMS.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Packaging Unit</label>
                  <select
                    value={formData.unit}
                    onChange={e => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  >
                    {PACKAGING_UNITS.map(u => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Therapeutic Category</label>
                  <select
                    value={formData.category}
                    onChange={e => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  >
                    {CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Brand / Manufacturer</label>
                  <input
                    type="text"
                    value={formData.brandName}
                    onChange={e => setFormData({ ...formData, brandName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    placeholder="e.g. GSK, Zenufa, Shelys, Cosmos"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Product Code (SKU)</label>
                  <input
                    type="text"
                    value={formData.productCode}
                    onChange={e => setFormData({ ...formData, productCode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Barcode / EAN</label>
                  <input
                    type="text"
                    value={formData.barcode}
                    onChange={e => setFormData({ ...formData, barcode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                    placeholder="Scan or auto"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Storage Shelf</label>
                  <input
                    type="text"
                    value={formData.storageLocation}
                    onChange={e => setFormData({ ...formData, storageLocation: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    placeholder="e.g. Shelf B-3, Fridge"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Minimum Alert Threshold</label>
                  <input
                    type="number"
                    value={formData.minStockLevel}
                    onChange={e => setFormData({ ...formData, minStockLevel: Number(e.target.value) || 10 })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    min="1"
                  />
                </div>
                <div className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    id="rxCheck"
                    checked={formData.prescriptionRequired}
                    onChange={e => setFormData({ ...formData, prescriptionRequired: e.target.checked })}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <label htmlFor="rxCheck" className="font-semibold text-slate-700">
                    Prescription Required (Rx Controlled)
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Usage / Clinical Notes</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  placeholder="Dosage instructions, side effects, contraindications..."
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-xs"
                >
                  <Save className="w-4 h-4" />
                  Save Medicine Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
