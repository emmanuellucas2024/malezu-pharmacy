import React, { useState } from 'react';
import { 
  Building2, 
  ShieldCheck, 
  Settings, 
  CheckCircle2, 
  ArrowRight, 
  ArrowLeft,
  Sparkles,
  Lock,
  Phone,
  Mail,
  MapPin,
  FileText
} from 'lucide-react';
import { PharmacySettings } from '../../types';
import { dbService } from '../../services/db';
import { translations, Language } from '../../i18n/translations';

interface SetupWizardProps {
  currentLang: Language;
  onComplete: () => void;
}

export const SetupWizard: React.FC<SetupWizardProps> = ({ currentLang, onComplete }) => {
  const t = translations[currentLang];
  const [step, setStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Step 1: Pharmacy Info
  const [pharmacyInfo, setPharmacyInfo] = useState({
    name: 'Malezu Nkwavi Pharmacy',
    tagline: 'Quality Pharmaceutical Care & Inventory Control',
    address: 'Malezu Nkwavi Plaza, Main Road',
    location: 'Dar es Salaam, Tanzania',
    phone: '+255 700 000 000',
    email: 'info@malezunkwavi.co.tz',
    tinNumber: '123-456-789',
    licenseNumber: 'TPB/TZ/PHARM/2026/089',
    businessHours: 'Mon - Sat: 08:00 - 22:00 | Sun: 09:00 - 20:00'
  });

  // Step 2: Administrator Account
  const [adminAccount, setAdminAccount] = useState({
    username: 'admin',
    password: '',
    confirmPassword: '',
    fullName: 'Pharmacy Owner / Super Admin',
    phone: '+255 700 000 000',
    email: 'owner@malezunkwavi.co.tz'
  });

  // Step 3: System Settings
  const [sysSettings, setSysSettings] = useState({
    currency: 'TZS',
    timezone: 'Africa/Dar_es_Salaam',
    language: currentLang,
    lowStockThreshold: 10,
    expiryWarningDays: 90,
    allowAdminExpiredOverride: false,
    receiptHeader: 'MALEZU NKWAVI PHARMACY\nQuality Medicines & Affordable Healthcare',
    receiptFooter: 'Thank you for choosing Malezu Nkwavi Pharmacy.\nGet well soon!'
  });

  const handleFinish = async () => {
    setErrorMsg('');
    if (!adminAccount.username || !adminAccount.password) {
      setErrorMsg('Admin username and password are required.');
      return;
    }
    if (adminAccount.password.length < 6) {
      setErrorMsg('Password should be at least 6 characters long.');
      return;
    }
    if (adminAccount.password !== adminAccount.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await dbService.completeSetupWizard(
        pharmacyInfo,
        {
          username: adminAccount.username,
          password: adminAccount.password,
          fullName: adminAccount.fullName,
          phone: adminAccount.phone,
          email: adminAccount.email
        },
        sysSettings
      );
      onComplete();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to complete setup.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-2xl">
        <div className="flex justify-center">
          <div className="w-16 h-16 rounded-2xl bg-emerald-600 flex items-center justify-center text-white shadow-xl shadow-emerald-900/40">
            <Building2 className="w-9 h-9" />
          </div>
        </div>
        <h2 className="mt-4 text-center text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          {t.setupWelcomeTitle}
        </h2>
        <p className="mt-2 text-center text-sm text-slate-400">
          {t.setupSubtitle}
        </p>

        {/* Step Progress */}
        <div className="mt-8 grid grid-cols-4 gap-2 text-center text-xs font-semibold">
          <div className={`p-2 rounded-lg border ${step >= 1 ? 'bg-emerald-950/80 border-emerald-600 text-emerald-300' : 'bg-slate-900 border-slate-800 text-slate-500'}`}>
            1. Pharmacy
          </div>
          <div className={`p-2 rounded-lg border ${step >= 2 ? 'bg-emerald-950/80 border-emerald-600 text-emerald-300' : 'bg-slate-900 border-slate-800 text-slate-500'}`}>
            2. Admin
          </div>
          <div className={`p-2 rounded-lg border ${step >= 3 ? 'bg-emerald-950/80 border-emerald-600 text-emerald-300' : 'bg-slate-900 border-slate-800 text-slate-500'}`}>
            3. Settings
          </div>
          <div className={`p-2 rounded-lg border ${step >= 4 ? 'bg-emerald-950/80 border-emerald-600 text-emerald-300' : 'bg-slate-900 border-slate-800 text-slate-500'}`}>
            4. Ready
          </div>
        </div>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-2xl">
        <div className="bg-slate-900 py-8 px-6 shadow-2xl border border-slate-800 sm:rounded-2xl sm:px-10">
          {errorMsg && (
            <div className="mb-6 p-4 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-200 text-sm">
              {errorMsg}
            </div>
          )}

          {/* STEP 1: Pharmacy Info */}
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
                <Building2 className="w-5 h-5 text-emerald-400" />
                {t.setupStep1}
              </h3>
              
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Pharmacy Business Name *
                </label>
                <input
                  type="text"
                  value={pharmacyInfo.name}
                  onChange={e => setPharmacyInfo({ ...pharmacyInfo, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                  placeholder="e.g. Malezu Nkwavi Pharmacy"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Location / City *
                  </label>
                  <input
                    type="text"
                    value={pharmacyInfo.location}
                    onChange={e => setPharmacyInfo({ ...pharmacyInfo, location: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                    placeholder="e.g. Dar es Salaam, Tanzania"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Physical Address
                  </label>
                  <input
                    type="text"
                    value={pharmacyInfo.address}
                    onChange={e => setPharmacyInfo({ ...pharmacyInfo, address: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                    placeholder="Street / Plaza / Building"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    value={pharmacyInfo.phone}
                    onChange={e => setPharmacyInfo({ ...pharmacyInfo, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                    placeholder="+255 7XX XXX XXX"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={pharmacyInfo.email}
                    onChange={e => setPharmacyInfo({ ...pharmacyInfo, email: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                    placeholder="info@malezunkwavi.co.tz"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    TIN / VAT Number
                  </label>
                  <input
                    type="text"
                    value={pharmacyInfo.tinNumber}
                    onChange={e => setPharmacyInfo({ ...pharmacyInfo, tinNumber: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                    placeholder="123-456-789"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    TPB / Regulatory License #
                  </label>
                  <input
                    type="text"
                    value={pharmacyInfo.licenseNumber}
                    onChange={e => setPharmacyInfo({ ...pharmacyInfo, licenseNumber: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                    placeholder="TPB/TZ/PHARM/..."
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shadow-sm transition"
                >
                  Next: Admin Account <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Administrator Account */}
          {step === 2 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                {t.setupStep2}
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Owner / Administrator Full Name *
                </label>
                <input
                  type="text"
                  value={adminAccount.fullName}
                  onChange={e => setAdminAccount({ ...adminAccount, fullName: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Admin Username *
                  </label>
                  <input
                    type="text"
                    value={adminAccount.username}
                    onChange={e => setAdminAccount({ ...adminAccount, username: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Admin Phone
                  </label>
                  <input
                    type="text"
                    value={adminAccount.phone}
                    onChange={e => setAdminAccount({ ...adminAccount, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Master Password *
                  </label>
                  <input
                    type="password"
                    value={adminAccount.password}
                    onChange={e => setAdminAccount({ ...adminAccount, password: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                    placeholder="Min. 6 characters"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    value={adminAccount.confirmPassword}
                    onChange={e => setAdminAccount({ ...adminAccount, confirmPassword: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                    placeholder="Re-type password"
                    required
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg transition"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!adminAccount.password || adminAccount.password !== adminAccount.confirmPassword) {
                      setErrorMsg('Please ensure passwords match and are provided.');
                      return;
                    }
                    setErrorMsg('');
                    setStep(3);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shadow-sm transition"
                >
                  Next: System Settings <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: System Settings */}
          {step === 3 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
                <Settings className="w-5 h-5 text-emerald-400" />
                {t.setupStep3}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Operating Currency
                  </label>
                  <input
                    type="text"
                    disabled
                    value="TZS — Tanzanian Shillings"
                    className="w-full px-3 py-2 bg-slate-800/60 border border-slate-700 rounded-lg text-slate-400 text-sm cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Timezone
                  </label>
                  <input
                    type="text"
                    disabled
                    value="Africa/Dar_es_Salaam (EAT +03:00)"
                    className="w-full px-3 py-2 bg-slate-800/60 border border-slate-700 rounded-lg text-slate-400 text-sm cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Low Stock Threshold (Units)
                  </label>
                  <input
                    type="number"
                    value={sysSettings.lowStockThreshold}
                    onChange={e => setSysSettings({ ...sysSettings, lowStockThreshold: Number(e.target.value) || 10 })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                    min="1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Expiry Warning Horizon (Days)
                  </label>
                  <select
                    value={sysSettings.expiryWarningDays}
                    onChange={e => setSysSettings({ ...sysSettings, expiryWarningDays: Number(e.target.value) || 90 })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                  >
                    <option value={30}>30 Days Ahead</option>
                    <option value={60}>60 Days Ahead</option>
                    <option value={90}>90 Days Ahead (Recommended)</option>
                    <option value={180}>180 Days Ahead</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Thermal Receipt Footer Note
                </label>
                <textarea
                  rows={2}
                  value={sysSettings.receiptFooter}
                  onChange={e => setSysSettings({ ...sysSettings, receiptFooter: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg transition"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shadow-sm transition"
                >
                  Next: Initialize Database <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Review & Initialize */}
          {step === 4 && (
            <div className="space-y-5 text-center">
              <div className="p-4 bg-emerald-950/60 border border-emerald-800/80 rounded-xl text-emerald-200">
                <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-400 mb-2" />
                <h4 className="font-bold text-base text-white">Ready to Initialize Production Database</h4>
                <p className="text-xs text-emerald-300/90 mt-1 max-w-lg mx-auto">
                  Malezu Nkwavi Pharmacy will be initialized with a clean production database (zero fake data). You will log in as administrator and begin entering your real inventory and operations.
                </p>
              </div>

              <div className="bg-slate-950 p-4 rounded-xl text-left text-xs space-y-2 border border-slate-800">
                <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                  <span className="text-slate-400">Pharmacy:</span>
                  <span className="font-semibold text-white">{pharmacyInfo.name}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                  <span className="text-slate-400">Admin Account:</span>
                  <span className="font-semibold text-emerald-400">{adminAccount.username} ({adminAccount.fullName})</span>
                </div>
                <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                  <span className="text-slate-400">Currency & Zone:</span>
                  <span className="font-semibold text-white">TZS &bull; Africa/Dar_es_Salaam</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Starting Data:</span>
                  <span className="font-semibold text-emerald-300">Clean Production (0 fake records)</span>
                </div>
              </div>

              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg transition"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-900/40 transition disabled:opacity-50"
                >
                  <Sparkles className="w-5 h-5" />
                  {isSubmitting ? 'Initializing Production DB...' : t.setupFinishBtn}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
