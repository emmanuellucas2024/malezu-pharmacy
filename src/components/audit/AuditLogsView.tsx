import React, { useState, useMemo } from 'react';
import { ShieldCheck, Search, Filter, Calendar, User, Key, Database, RefreshCw } from 'lucide-react';
import { PharmacyDatabase } from '../../types';
import { formatDateTime } from '../../utils/finance';
import { translations, Language } from '../../i18n/translations';
import { EmptyState } from '../common/EmptyState';

interface AuditLogsViewProps {
  db: PharmacyDatabase;
  currentLang: Language;
}

export const AuditLogsView: React.FC<AuditLogsViewProps> = ({ db, currentLang }) => {
  const t = translations[currentLang];
  const [search, setSearch] = useState<string>('');
  const [actionFilter, setActionFilter] = useState<string>('all');

  const logs = db.auditLogs || [];

  const filteredLogs = useMemo(() => {
    return logs.filter(l => {
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase().trim();
      return (
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.userName.toLowerCase().includes(q) ||
        (l.entityId && l.entityId.toLowerCase().includes(q))
      );
    });
  }, [logs, search, actionFilter]);

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            {t.auditTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cryptographically timestamped, tamper-evident record of all system events and user actions.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search audit trail by user, action, entity ID or details..."
            className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={actionFilter}
            onChange={e => setActionFilter(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-emerald-500 shadow-2xs"
          >
            <option value="all">All Audit Actions</option>
            <option value="user_login">User Logins</option>
            <option value="sale_completed">Sales Completed</option>
            <option value="stock_adjusted">Stock Adjustments</option>
            <option value="purchase_received">Purchases Received</option>
            <option value="credit_payment_received">Credit Payments</option>
            <option value="expense_added">Expenses Added</option>
            <option value="database_backup">Database Backups</option>
            <option value="first_time_setup">System Initializations</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      {filteredLogs.length === 0 ? (
        <EmptyState
          title="No audit events logged yet"
          description="Every security event, login, sale, and stock adjustment is automatically recorded here."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Staff / User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Event Details</th>
                  <th className="px-4 py-3">Client / IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map(log => (
                  <tr key={log.id} className="hover:bg-slate-50/60 transition">
                    <td className="px-4 py-3 text-slate-500 font-mono text-2xs whitespace-nowrap">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{log.userName}</td>
                    <td className="px-4 py-3">
                      <span className="px-1.5 py-0.5 rounded text-3xs font-bold uppercase bg-slate-100 text-slate-700">
                        {log.userRole}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded text-2xs font-mono font-semibold bg-emerald-50 text-emerald-800">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700 max-w-md">
                      <div>{log.details}</div>
                      {log.entityId && (
                        <div className="text-3xs text-slate-400 font-mono mt-0.5">Entity ID: {log.entityId}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400 font-mono text-3xs">
                      {log.ipAddress || '127.0.0.1 (Local)'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
