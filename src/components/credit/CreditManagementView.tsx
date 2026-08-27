import React, { useState, useMemo } from 'react';
import { 
  CreditCard, 
  Plus, 
  Search, 
  DollarSign, 
  User, 
  Phone, 
  AlertCircle, 
  CheckCircle2, 
  History, 
  X, 
  ArrowDownRight,
  ArrowUpRight
} from 'lucide-react';
import { PharmacyDatabase, Customer, CreditPayment, UserRole } from '../../types';
import { dbService } from '../../services/db';
import { formatTZS, formatDateOnly, formatDateTime } from '../../utils/finance';
import { translations, Language } from '../../i18n/translations';
import { EmptyState } from '../common/EmptyState';

interface CreditManagementViewProps {
  db: PharmacyDatabase;
  currentLang: Language;
  userRole?: UserRole;
}

export const CreditManagementView: React.FC<CreditManagementViewProps> = ({ db, currentLang, userRole }) => {
  const t = translations[currentLang];
  const [search, setSearch] = useState<string>('');
  
  // Modals
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState<boolean>(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState<boolean>(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // Forms
  const [custForm, setCustForm] = useState({
    name: '',
    phone: '',
    address: '',
    creditLimit: 200000,
    nationalId: '',
    notes: ''
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: 0,
    paymentMethod: 'cash' as 'cash' | 'mobile_money' | 'bank_transfer',
    notes: ''
  });

  const customers = db.customers || [];
  const creditPayments = db.creditPayments || [];

  const totalOutstandingCredit = useMemo(() => {
    return customers.reduce((acc, c) => acc + (c.creditBalance || 0), 0);
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    if (!search.trim()) return customers;
    const q = search.toLowerCase().trim();
    return customers.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      (c.nationalId && c.nationalId.toLowerCase().includes(q))
    );
  }, [customers, search]);

  const handleAddCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custForm.name.trim() || !custForm.phone.trim()) {
      alert('Name and Phone are required.');
      return;
    }
    dbService.addCustomer({
      name: custForm.name.trim(),
      phone: custForm.phone.trim(),
      address: custForm.address,
      creditLimit: Number(custForm.creditLimit) || 0,
      nationalId: custForm.nationalId,
      notes: custForm.notes
    });
    setIsAddCustomerOpen(false);
  };

  const handleRecordPaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    if (paymentForm.amount <= 0) {
      alert('Payment amount must be greater than zero.');
      return;
    }
    dbService.recordCreditPayment(
      selectedCustomer.id,
      paymentForm.amount,
      paymentForm.paymentMethod,
      paymentForm.notes
    );
    setIsRecordPaymentOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-600" />
            {t.creditTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage customer credit accounts, track unpaid balances, and record debt recovery payments.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <div className="text-3xs font-bold text-slate-400 uppercase">Total Pharmacy Receivables</div>
            <div className="text-base font-bold text-rose-600">{formatTZS(totalOutstandingCredit)}</div>
          </div>
          <button
            onClick={() => {
              setCustForm({
                name: '',
                phone: '',
                address: '',
                creditLimit: 200000,
                nationalId: '',
                notes: ''
              });
              setIsAddCustomerOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>Register Patient</span>
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search customer by name, phone number, or ID..."
          className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
        />
      </div>

      {/* Customers Table */}
      {filteredCustomers.length === 0 ? (
        <EmptyState
          title="No customer credit accounts found"
          description="Register regular customers or patients to allow credit sales and track their balance."
          actionText="+ Register First Patient / Customer"
          onAction={() => setIsAddCustomerOpen(true)}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Patient / Customer Name</th>
                  <th className="px-4 py-3">Phone & Address</th>
                  <th className="px-4 py-3 text-right">Credit Limit</th>
                  <th className="px-4 py-3 text-right">Outstanding Debt</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map(c => {
                  const hasDebt = (c.creditBalance || 0) > 0;
                  const isOverLimit = c.creditLimit > 0 && (c.creditBalance || 0) >= c.creditLimit;

                  return (
                    <tr key={c.id} className="hover:bg-slate-50/60 transition">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{c.name}</div>
                        {c.nationalId && <div className="text-3xs text-slate-400">ID: {c.nationalId}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div>{c.phone}</div>
                        {c.address && <div className="text-3xs text-slate-400">{c.address}</div>}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700 font-medium">
                        {formatTZS(c.creditLimit)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-bold text-sm ${hasDebt ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {formatTZS(c.creditBalance || 0)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isOverLimit ? (
                          <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded-full text-3xs font-bold">
                            Limit Exceeded
                          </span>
                        ) : hasDebt ? (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-3xs font-bold">
                            Active Debt
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-3xs font-semibold">
                            Cleared
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {hasDebt && (
                          <button
                            onClick={() => {
                              setSelectedCustomer(c);
                              setPaymentForm({
                                amount: c.creditBalance,
                                paymentMethod: 'cash',
                                notes: 'Debt settlement payment'
                              });
                              setIsRecordPaymentOpen(true);
                            }}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-2xs font-semibold transition"
                          >
                            Receive Payment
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

      {/* Add Customer Modal */}
      {isAddCustomerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-400" />
                Register Customer / Patient Account
              </h3>
              <button onClick={() => setIsAddCustomerOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddCustomerSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  value={custForm.name}
                  onChange={e => setCustForm({ ...custForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  placeholder="e.g. Hassan Mwinyi"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    type="text"
                    value={custForm.phone}
                    onChange={e => setCustForm({ ...custForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    placeholder="+255 7XX XXX XXX"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Credit Limit (TZS)</label>
                  <input
                    type="number"
                    value={custForm.creditLimit}
                    onChange={e => setCustForm({ ...custForm, creditLimit: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold"
                    min="0"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Physical Location / Address</label>
                <input
                  type="text"
                  value={custForm.address}
                  onChange={e => setCustForm({ ...custForm, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  placeholder="e.g. Malezu Street, House #4"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddCustomerOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-xs"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Debt Payment Modal */}
      {isRecordPaymentOpen && selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-400" />
                Receive Credit Payment
              </h3>
              <button onClick={() => setIsRecordPaymentOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRecordPaymentSubmit} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900">{selectedCustomer.name}</div>
                <div className="text-2xs text-slate-500">Phone: {selectedCustomer.phone}</div>
                <div className="mt-2 text-xs font-bold text-rose-600">
                  Current Balance Owed: {formatTZS(selectedCustomer.creditBalance)}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Amount to Pay (TZS) *</label>
                <input
                  type="number"
                  value={paymentForm.amount}
                  onChange={e => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-emerald-700"
                  max={selectedCustomer.creditBalance}
                  min="1"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={paymentForm.paymentMethod}
                  onChange={e => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value as any })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="cash">Cash</option>
                  <option value="mobile_money">Mobile Money (M-Pesa / Tigo / Airtel)</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notes / Reference</label>
                <input
                  type="text"
                  value={paymentForm.notes}
                  onChange={e => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  placeholder="e.g. Receipt #, cash deposit, etc."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsRecordPaymentOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-xs"
                >
                  Confirm & Reduce Debt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
