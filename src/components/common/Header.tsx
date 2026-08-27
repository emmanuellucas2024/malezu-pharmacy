import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Wifi, 
  WifiOff, 
  Globe, 
  User as UserIcon, 
  LogOut, 
  Smartphone, 
  Monitor, 
  ShieldCheck, 
  Network,
  FlaskConical
} from 'lucide-react';
import { User, PharmacySettings } from '../../types';
import { translations, Language } from '../../i18n/translations';

interface HeaderProps {
  currentLang: Language;
  onToggleLang: () => void;
  currentUser: User | null;
  onLogout: () => void;
  isOwnerRemoteView: boolean;
  onToggleOwnerRemoteView: () => void;
  isTestMode: boolean;
  onToggleTestMode: () => void;
  onOpenLanGuide: () => void;
  onOpenLogin: () => void;
  settings: PharmacySettings;
}

export const Header: React.FC<HeaderProps> = ({
  currentLang,
  onToggleLang,
  currentUser,
  onLogout,
  isOwnerRemoteView,
  onToggleOwnerRemoteView,
  isTestMode,
  onToggleTestMode,
  onOpenLanGuide,
  onOpenLogin,
  settings
}) => {
  const t = translations[currentLang];
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [serverHost, setServerHost] = useState<string>('Localhost:3000');

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Fetch LAN info if available
    fetch('/api/lan-info')
      .then(res => res.json())
      .then(data => {
        if (data && data.primaryIp) {
          setServerHost(`${data.primaryIp}:${data.port}`);
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-slate-900 border-b border-slate-800 text-white shadow-sm">
      {/* Test Sandbox Banner */}
      {isTestMode && (
        <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-semibold flex items-center justify-between shadow-inner">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4" />
            <span>{t.testModeBanner}</span>
          </div>
          <button
            onClick={onToggleTestMode}
            className="px-2 py-0.5 bg-slate-950 text-white rounded text-2xs hover:bg-slate-800 transition"
          >
            Switch to Production Database
          </button>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Pharmacy Branding */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-900/30">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base sm:text-lg tracking-tight text-white">
                  {settings.name || 'Malezu Nkwavi Pharmacy'}
                </span>
                <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded text-2xs font-medium bg-emerald-950 text-emerald-300 border border-emerald-800/80">
                  TZS (EAT)
                </span>
              </div>
              <p className="text-2xs text-slate-400 hidden sm:block">
                {settings.location || 'Tanzania'} &bull; {settings.licenseNumber || 'Registered'}
              </p>
            </div>
          </div>

          {/* Center / Network & Status indicators */}
          <div className="hidden lg:flex items-center gap-3">
            {/* LAN Server IP */}
            <button
              onClick={onOpenLanGuide}
              className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 text-xs text-slate-300 transition"
              title="Click to view Local Network (LAN) & multi-device connection guide"
            >
              <Network className="w-3.5 h-3.5 text-emerald-400" />
              <span>LAN: {serverHost}</span>
            </button>

            {/* Offline / Online state */}
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${
              isOnline 
                ? 'bg-emerald-950/70 border-emerald-800/80 text-emerald-300' 
                : 'bg-amber-950/70 border-amber-800/80 text-amber-300'
            }`}>
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{isOnline ? t.onlineMode : t.offlineMode}</span>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language Switcher */}
            <button
              onClick={onToggleLang}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition"
              title="Change Language (English / Kiswahili)"
            >
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              <span>{currentLang === 'en' ? 'SW' : 'EN'}</span>
            </button>

            {/* Owner Remote View Toggle */}
            <button
              onClick={onToggleOwnerRemoteView}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                isOwnerRemoteView
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500 shadow-xs'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
              title="Switch between Local Pharmacy Server and Remote Owner Mobile View"
            >
              {isOwnerRemoteView ? (
                <>
                  <Monitor className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Desktop Server</span>
                </>
              ) : (
                <>
                  <Smartphone className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="hidden sm:inline">Owner Mobile</span>
                </>
              )}
            </button>

            {/* User Session / Login */}
            {currentUser ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-semibold text-white leading-tight">
                    {currentUser.fullName}
                  </div>
                  <div className="text-2xs text-emerald-400 font-medium capitalize">
                    {currentUser.role === 'admin' ? t.adminRole : currentUser.role === 'pharmacist' ? t.pharmacistRole : t.cashierRole}
                  </div>
                </div>
                <button
                  onClick={onLogout}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition"
                  title={t.logout}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenLogin}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
