import React from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Pill,
  Layers,
  ArrowLeftRight,
  Truck,
  Building,
  CreditCard,
  ReceiptText,
  FileBarChart,
  ShieldCheck,
  Settings,
  AlertTriangle
} from 'lucide-react';
import { UserRole } from '../../types';
import { translations, Language } from '../../i18n/translations';

export type TabId = 
  | 'dashboard'
  | 'pos'
  | 'medicines'
  | 'batches'
  | 'movements'
  | 'purchases'
  | 'credit'
  | 'expenses'
  | 'suppliers'
  | 'reports'
  | 'audit'
  | 'settings';

interface SidebarProps {
  currentTab: TabId;
  onTabChange: (tab: TabId) => void;
  currentLang: Language;
  userRole?: UserRole;
  lowStockCount?: number;
  expiringCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onTabChange,
  currentLang,
  userRole = 'cashier',
  lowStockCount = 0,
  expiringCount = 0
}) => {
  const t = translations[currentLang];

  interface NavItem {
    id: TabId;
    label: string;
    icon: React.ReactNode;
    allowedRoles: UserRole[];
    badge?: number;
    badgeColor?: string;
  }

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: t.navDashboard,
      icon: <LayoutDashboard className="w-4 h-4" />,
      allowedRoles: ['admin', 'pharmacist', 'cashier']
    },
    {
      id: 'pos',
      label: t.navPos,
      icon: <ShoppingCart className="w-4 h-4" />,
      allowedRoles: ['admin', 'pharmacist', 'cashier']
    },
    {
      id: 'medicines',
      label: t.navMedicines,
      icon: <Pill className="w-4 h-4" />,
      allowedRoles: ['admin', 'pharmacist', 'cashier'],
      badge: lowStockCount > 0 ? lowStockCount : undefined,
      badgeColor: 'bg-amber-500 text-white'
    },
    {
      id: 'batches',
      label: t.navBatches,
      icon: <Layers className="w-4 h-4" />,
      allowedRoles: ['admin', 'pharmacist', 'cashier'],
      badge: expiringCount > 0 ? expiringCount : undefined,
      badgeColor: 'bg-rose-500 text-white'
    },
    {
      id: 'movements',
      label: t.navStockMovement,
      icon: <ArrowLeftRight className="w-4 h-4" />,
      allowedRoles: ['admin', 'pharmacist']
    },
    {
      id: 'purchases',
      label: t.navPurchases,
      icon: <Truck className="w-4 h-4" />,
      allowedRoles: ['admin', 'pharmacist']
    },
    {
      id: 'credit',
      label: t.navCredit,
      icon: <CreditCard className="w-4 h-4" />,
      allowedRoles: ['admin', 'pharmacist', 'cashier']
    },
    {
      id: 'expenses',
      label: t.navExpenses,
      icon: <ReceiptText className="w-4 h-4" />,
      allowedRoles: ['admin', 'pharmacist']
    },
    {
      id: 'suppliers',
      label: t.navSuppliers,
      icon: <Building className="w-4 h-4" />,
      allowedRoles: ['admin', 'pharmacist']
    },
    {
      id: 'reports',
      label: t.navReports,
      icon: <FileBarChart className="w-4 h-4" />,
      allowedRoles: ['admin', 'pharmacist']
    },
    {
      id: 'audit',
      label: t.navAudit,
      icon: <ShieldCheck className="w-4 h-4" />,
      allowedRoles: ['admin']
    },
    {
      id: 'settings',
      label: t.navSettings,
      icon: <Settings className="w-4 h-4" />,
      allowedRoles: ['admin']
    }
  ];

  const visibleItems = navItems.filter(item => {
    const role = userRole || 'cashier';
    return (item.allowedRoles as string[]).includes(role);
  });

  return (
    <aside className="w-60 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 min-h-[calc(100vh-4rem)]">
      <div className="p-3 flex-1 overflow-y-auto space-y-1">
        <div className="text-3xs font-semibold uppercase tracking-wider text-slate-400 px-3 py-2">
          {userRole === 'admin' ? 'Admin / Management' : userRole === 'pharmacist' ? 'Pharmacy Dispensing' : 'Cashier Counter'}
        </div>

        {visibleItems.map(item => {
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <span className={isActive ? 'text-white' : 'text-slate-400'}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span className={`px-1.5 py-0.5 text-3xs font-bold rounded-full ${item.badgeColor || 'bg-rose-500 text-white'}`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="p-3 border-t border-slate-800 text-3xs text-slate-500 flex items-center justify-between">
        <span>Malezu System v1.0</span>
        <span className="flex items-center gap-1 text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          Ready
        </span>
      </div>
    </aside>
  );
};
