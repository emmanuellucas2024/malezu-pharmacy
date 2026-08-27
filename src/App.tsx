/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { dbService } from './services/db';
import { PharmacyDatabase, User, UserRole } from './types';
import { Language, translations } from './i18n/translations';
import { SetupWizard } from './components/setup/SetupWizard';
import { LoginModal } from './components/auth/LoginModal';
import { Header } from './components/common/Header';
import { Sidebar, TabId } from './components/common/Sidebar';

// Views
import { DashboardView } from './components/dashboard/DashboardView';
import { PosView } from './components/pos/PosView';
import { MedicinesView } from './components/inventory/MedicinesView';
import { BatchesView } from './components/inventory/BatchesView';
import { StockMovementsView } from './components/inventory/StockMovementsView';
import { PurchasesView } from './components/purchases/PurchasesView';
import { CreditManagementView } from './components/credit/CreditManagementView';
import { ExpensesView } from './components/expenses/ExpensesView';
import { SuppliersView } from './components/suppliers/SuppliersView';
import { ReportsView } from './components/reports/ReportsView';
import { AuditLogsView } from './components/audit/AuditLogsView';
import { SettingsView } from './components/settings/SettingsView';

export default function App() {
  const [db, setDb] = useState<PharmacyDatabase>(() => dbService.getDatabase());
  const [currentUser, setCurrentUser] = useState<User | null>(() => dbService.getCurrentUser());
  const [currentLang, setCurrentLang] = useState<Language>(() => (db.settings?.language as Language) || 'en');
  const [currentTab, setCurrentTab] = useState<TabId>('dashboard');
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);

  // Subscribe to DB updates
  useEffect(() => {
    const unsubscribe = dbService.subscribe((updatedDb) => {
      setDb({ ...updatedDb });
      setCurrentUser(dbService.getCurrentUser());
      if (updatedDb.settings?.language) {
        setCurrentLang(updatedDb.settings.language as Language);
      }
    });

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsubscribe();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const isSetupDone = dbService.isSetupCompleted();

  // If first-time setup is not completed, display Setup Wizard
  if (!isSetupDone) {
    return (
      <SetupWizard
        currentLang={currentLang}
        onLanguageChange={setCurrentLang}
        onCompleted={() => {
          setDb(dbService.getDatabase());
          setCurrentUser(dbService.getCurrentUser());
          setCurrentTab('dashboard');
        }}
      />
    );
  }

  // If user is not logged in, prompt login
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
        <LoginModal
          isOpen={true}
          currentLang={currentLang}
          onLanguageChange={setCurrentLang}
          onSuccess={(user) => {
            setCurrentUser(user);
            setShowLoginModal(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/70 flex flex-col antialiased text-slate-900 selection:bg-emerald-500 selection:text-white">
      {/* Top Header */}
      <Header
        pharmacyName={db.settings?.name || 'Malezu Nkwavi Pharmacy'}
        location={db.settings?.location || 'Tanzania'}
        currentUser={currentUser}
        currentLang={currentLang}
        onLanguageChange={(lang) => {
          setCurrentLang(lang);
          dbService.updateSettings({ language: lang });
        }}
        onLogout={() => {
          dbService.logout();
          setCurrentUser(null);
        }}
        isOnline={isOnline}
      />

      {/* Main Container Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Navigation Sidebar */}
        <Sidebar
          currentTab={currentTab}
          onTabChange={setCurrentTab}
          currentLang={currentLang}
          userRole={currentUser.role}
        />

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {currentTab === 'dashboard' && (
            <DashboardView
              db={db}
              currentLang={currentLang}
              onNavigate={setCurrentTab}
              userRole={currentUser.role}
            />
          )}

          {currentTab === 'pos' && (
            <PosView
              db={db}
              currentLang={currentLang}
              userRole={currentUser.role}
            />
          )}

          {currentTab === 'medicines' && (
            <MedicinesView
              db={db}
              currentLang={currentLang}
              userRole={currentUser.role}
              onViewBatchesForMed={(medId) => setCurrentTab('batches')}
            />
          )}

          {currentTab === 'batches' && (
            <BatchesView
              db={db}
              currentLang={currentLang}
              userRole={currentUser.role}
            />
          )}

          {currentTab === 'movements' && (
            <StockMovementsView
              db={db}
              currentLang={currentLang}
            />
          )}

          {currentTab === 'purchases' && (
            <PurchasesView
              db={db}
              currentLang={currentLang}
              userRole={currentUser.role}
            />
          )}

          {currentTab === 'credit' && (
            <CreditManagementView
              db={db}
              currentLang={currentLang}
              userRole={currentUser.role}
            />
          )}

          {currentTab === 'expenses' && (
            <ExpensesView
              db={db}
              currentLang={currentLang}
              userRole={currentUser.role}
            />
          )}

          {currentTab === 'suppliers' && (
            <SuppliersView
              db={db}
              currentLang={currentLang}
              userRole={currentUser.role}
            />
          )}

          {currentTab === 'reports' && (
            <ReportsView
              db={db}
              currentLang={currentLang}
              userRole={currentUser.role}
            />
          )}

          {currentTab === 'audit' && (
            <AuditLogsView
              db={db}
              currentLang={currentLang}
            />
          )}

          {currentTab === 'settings' && (
            <SettingsView
              db={db}
              currentLang={currentLang}
              onLanguageChange={(lang) => {
                setCurrentLang(lang);
                dbService.updateSettings({ language: lang });
              }}
              currentUserRole={currentUser.role}
            />
          )}
        </main>
      </div>
    </div>
  );
}
