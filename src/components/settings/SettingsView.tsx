import React, { useState } from 'react';
import { 
  Settings as SettingsIcon, 
  Building, 
  Users, 
  Globe, 
  Wifi, 
  Database, 
  Save, 
  Download, 
  Upload, 
  AlertTriangle, 
  ShieldAlert, 
  UserPlus, 
  CheckCircle2, 
  Trash2,
  Lock,
  QrCode
} from 'lucide-react';
import { PharmacyDatabase, PharmacySettings, User, UserRole } from '../../types';
import { dbService } from '../../services/db';
import { translations, Language } from '../../i18n/translations';

interface SettingsViewProps {
  db: PharmacyDatabase;
  currentLang: Language;
  onLanguageChange: (lang: Language) => void;
  currentUserRole?: UserRole;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  db,
  currentLang,
  onLanguageChange,
  currentUserRole
}) => {
  const t = translations[currentLang];
  const [activeTab, setActiveTab] = useState<'general' | 'users' | 'lan' | 'backup'>('general');
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  // Settings State
  const [generalSettings, setGeneralSettings] = useState<PharmacySettings>({
    ...db.settings
  });

  // User Management Form State
  const [isAddUserOpen, setIsAddUserOpen] = useState<boolean>(false);
  const [newUserForm, setNewUserForm] = useState({
    username: '',
    name: '',
    role: 'cashier' as UserRole,
    password: '',
    phone: '',
    email: ''
  });

  const users = db.users || [];

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    dbService.updateSettings(generalSettings);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserForm.username.trim() || !newUserForm.password || !newUserForm.name.trim()) {
      alert('Username, password and name are required.');
      return;
    }
    try {
      await dbService.addUser({
        ...newUserForm,
        username: newUserForm.username.trim().toLowerCase(),
        name: newUserForm.name.trim(),
        status: 'active'
      });
      setIsAddUserOpen(false);
      setNewUserForm({
        username: '',
        name: '',
        role: 'cashier',
        password: '',
        phone: '',
        email: ''
      });
    } catch (err: any) {
      alert(err?.message || 'Failed to create user.');
    }
  };

  const handleExportBackup = () => {
    const jsonStr = dbService.exportBackupJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `malezu_nkwavi_pharmacy_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const res = dbService.importBackupJson(content);
        if (res.success) {
          alert('Database restored successfully! The page will now reload.');
          window.location.reload();
        } else {
          alert(`Import failed: ${res.error}`);
        }
      } catch (err: any) {
        alert(`Failed to parse backup file: ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-emerald-600" />
            {t.settingsTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pharmacy identity, LAN local server configuration, user roles, and database maintenance.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('general')}
          className={`px-4 py-2.5 border-b-2 transition flex items-center gap-2 ${
            activeTab === 'general'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Building className="w-4 h-4" />
          General & Receipt Setup
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2.5 border-b-2 transition flex items-center gap-2 ${
            activeTab === 'users'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Users className="w-4 h-4" />
          User Roles & Staff ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('lan')}
          className={`px-4 py-2.5 border-b-2 transition flex items-center gap-2 ${
            activeTab === 'lan'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Wifi className="w-4 h-4" />
          LAN Multi-Device Setup
        </button>
        <button
          onClick={() => setActiveTab('backup')}
          className={`px-4 py-2.5 border-b-2 transition flex items-center gap-2 ${
            activeTab === 'backup'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Database className="w-4 h-4" />
          Backup & Data Safety
        </button>
      </div>

      {savedSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Settings saved successfully!
        </div>
      )}

      {/* TAB 1: General Settings */}
      {activeTab === 'general' && (
        <form onSubmit={handleSaveSettings} className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{t.pharmacyName} *</label>
              <input
                type="text"
                value={generalSettings.name}
                onChange={e => setGeneralSettings({ ...generalSettings, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{t.locationCity}</label>
              <input
                type="text"
                value={generalSettings.location}
                onChange={e => setGeneralSettings({ ...generalSettings, location: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{t.phoneContact}</label>
              <input
                type="text"
                value={generalSettings.phone}
                onChange={e => setGeneralSettings({ ...generalSettings, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{t.tinNumber}</label>
              <input
                type="text"
                value={generalSettings.tinNumber || ''}
                onChange={e => setGeneralSettings({ ...generalSettings, tinNumber: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                placeholder="e.g. 100-234-567"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{t.licenseNumber}</label>
              <input
                type="text"
                value={generalSettings.licenseNumber || ''}
                onChange={e => setGeneralSettings({ ...generalSettings, licenseNumber: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                placeholder="e.g. PB-TZ-2026-99"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">FEFO Expiry Alert Horizon (Days)</label>
              <select
                value={generalSettings.expiryWarningDays || 90}
                onChange={e => setGeneralSettings({ ...generalSettings, expiryWarningDays: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value={30}>30 Days Ahead</option>
                <option value={60}>60 Days Ahead</option>
                <option value={90}>90 Days Ahead (Recommended)</option>
                <option value={180}>180 Days Ahead (6 Months)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{t.languageSelection}</label>
              <select
                value={currentLang}
                onChange={e => {
                  const val = e.target.value as Language;
                  onLanguageChange(val);
                  setGeneralSettings({ ...generalSettings, language: val });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="en">English</option>
                <option value="sw">Kiswahili (Tanzania)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">{t.receiptFooter}</label>
            <input
              type="text"
              value={generalSettings.receiptFooter || ''}
              onChange={e => setGeneralSettings({ ...generalSettings, receiptFooter: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              placeholder="Thank you for choosing Malezu Nkwavi Pharmacy."
            />
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-200">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-xs transition"
            >
              <Save className="w-4 h-4" />
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: User Roles & Staff */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Pharmacy Staff Accounts</h3>
              <p className="text-2xs text-slate-500">Role-based permissions (Cashier, Pharmacist, Storekeeper, Manager, Admin)</p>
            </div>
            {currentUserRole === 'admin' && (
              <button
                onClick={() => setIsAddUserOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Staff Member</span>
              </button>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="p-3">Staff Name</th>
                  <th className="p-3">Username</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-slate-50/60 transition">
                    <td className="p-3 font-bold text-slate-900">{u.name}</td>
                    <td className="p-3 font-mono text-slate-600">@{u.username}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded text-2xs font-semibold uppercase bg-slate-100 text-slate-700">
                        {u.role}
                      </span>
                    </td>
                    <td className="p-3 text-slate-500">{u.phone || '-'}</td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-3xs font-semibold">
                        {u.status || 'Active'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add Staff Modal */}
          {isAddUserOpen && (
            <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
                <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-emerald-400" />
                    Add Staff Member
                  </h3>
                  <button onClick={() => setIsAddUserOpen(false)} className="text-slate-400 hover:text-white">
                    ×
                  </button>
                </div>
                <form onSubmit={handleCreateUser} className="p-6 space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                    <input
                      type="text"
                      value={newUserForm.name}
                      onChange={e => setNewUserForm({ ...newUserForm, name: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                      placeholder="e.g. Amina Kassim"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Username *</label>
                      <input
                        type="text"
                        value={newUserForm.username}
                        onChange={e => setNewUserForm({ ...newUserForm, username: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                        placeholder="e.g. amina"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Role *</label>
                      <select
                        value={newUserForm.role}
                        onChange={e => setNewUserForm({ ...newUserForm, role: e.target.value as any })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                      >
                        <option value="cashier">Cashier</option>
                        <option value="pharmacist">Pharmacist</option>
                        <option value="storekeeper">Storekeeper</option>
                        <option value="manager">Manager</option>
                        <option value="admin">Administrator / Owner</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Initial Password *</label>
                    <input
                      type="password"
                      value={newUserForm.password}
                      onChange={e => setNewUserForm({ ...newUserForm, password: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                      placeholder="••••••••"
                      required
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setIsAddUserOpen(false)}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-xs"
                    >
                      Save Account
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LAN Local Server Setup */}
      {activeTab === 'lan' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-5 text-xs">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <Wifi className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">{t.lanGuideTitle}</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {t.lanGuideSubtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-slate-100">
            <div className="space-y-3">
              <h4 className="font-bold text-slate-800 text-xs">Step-by-step Connection Guide:</h4>
              <ol className="list-decimal pl-4 space-y-2 text-slate-600 text-xs">
                <li>Ensure the Main Server computer is running Malezu Nkwavi Pharmacy on Port 3000.</li>
                <li>Connect other POS laptops, tablets, or phones to the <strong>same Wi-Fi router / local LAN network</strong>.</li>
                <li>Open Google Chrome or Safari on the second device.</li>
                <li>
                  Enter the Server IP address: <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">http://[SERVER_IP]:3000</span>
                </li>
                <li>Log in using Cashier credentials. All sales synchronize automatically to the central database.</li>
              </ol>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center space-y-2">
              <div className="font-bold text-slate-900 text-xs">Offline-First Operational Guarantee</div>
              <p className="text-2xs text-slate-500 leading-relaxed">
                If the Wi-Fi connection drops temporarily, the client continues processing sales locally using browser storage and syncs changes once reconnecting.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Backup & Data Safety */}
      {activeTab === 'backup' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-6 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Export */}
            <div className="p-5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-2">
                <Download className="w-5 h-5 text-emerald-600" />
                <h4 className="font-bold text-slate-900 text-sm">Download JSON Database Backup</h4>
              </div>
              <p className="text-2xs text-slate-500 leading-relaxed">
                Creates a single encrypted snapshot containing all medicines, batches, sales, audit logs, and settings. Store this safely on an external USB flash drive.
              </p>
              <button
                onClick={handleExportBackup}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-xs transition flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Export Backup File Now</span>
              </button>
            </div>

            {/* Restore */}
            <div className="p-5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-600" />
                <h4 className="font-bold text-slate-900 text-sm">Restore Database from Backup</h4>
              </div>
              <p className="text-2xs text-slate-500 leading-relaxed">
                Restore previous data from a valid JSON backup file. All current records will be updated to match the backup state.
              </p>
              <label className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-lg shadow-xs transition flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Select & Restore JSON File</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
