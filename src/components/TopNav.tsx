import { LayoutDashboard, LogOut, Moon, RefreshCw, Settings, Store, Sun, User } from 'lucide-react';
import { useState } from 'react';
import { CashierRole, NavTab } from '../types/pos';
import { PWAInstallButton } from './PWAInstallButton';

interface TopNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isEffectivelyOnline: boolean;
  isCloudConfigured: boolean;
  isSyncing: boolean;
  unsyncedCount: number;
  heldCount: number;
  storeName: string;
  cashierName: string;
  cashierRole: CashierRole;
  canManageMaster: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onToggleSimulatedOffline: () => void;
  onManualSync: () => void;
  onLogout: () => void;
  onOpenCashierSettings: () => void;
  onChangePin: () => void;
}

export function TopNav({
  activeTab,
  onSelectTab,
  isEffectivelyOnline,
  isCloudConfigured,
  isSyncing,
  unsyncedCount,
  heldCount,
  storeName,
  cashierName,
  cashierRole,
  canManageMaster,
  theme,
  onToggleTheme,
  onToggleSimulatedOffline,
  onManualSync,
  onLogout,
  onOpenCashierSettings,
  onChangePin,
}: TopNavProps) {
  const [showCashierMenu, setShowCashierMenu] = useState<boolean>(false);

  const tabs: { id: NavTab; label: string; shortLabel: string; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dasbor' },
    { id: 'kasir', label: 'Kasir', shortLabel: 'Kasir' },
    { id: 'master', label: 'Master Barang', shortLabel: 'Barang' },
    {
      id: 'riwayat',
      label: 'Riwayat & Laporan',
      shortLabel: 'Riwayat',
      badge: heldCount + unsyncedCount > 0 ? heldCount + unsyncedCount : undefined,
    },
  ];

  const visibleTabs = canManageMaster
    ? tabs
    : tabs.filter((tab) => tab.id !== 'master');

  const networkLabel = !isEffectivelyOnline
    ? `Offline · ${unsyncedCount} Antrean`
    : unsyncedCount > 0
      ? `Online · ${unsyncedCount} Perlu Sync`
      : isCloudConfigured
        ? 'Online · Supabase Synced'
        : 'Online · Mode Demo Lokal';

  const mobileNetworkLabel = !isEffectivelyOnline
    ? `Offline (${unsyncedCount})`
    : isCloudConfigured
      ? 'Online'
      : 'Demo';

  const isAmberStatus = !isEffectivelyOnline || unsyncedCount > 0;

  return (
    <>
      <header className="min-h-[56px] bg-white border-b border-slate-200 px-3 sm:px-gutter-lg flex items-center justify-between gap-2 md:gap-gutter-lg sticky top-0 z-30">
        {/* Left: Colorful Store Logo, Name & Desktop Navigation Tabs */}
        <div className="flex items-center gap-3 md:gap-gutter-xl min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="flex items-center gap-2 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded cursor-pointer"
          >
            <div className="w-8 h-8 rounded-md bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Store className="w-[18px] h-[18px]" aria-hidden="true" />
            </div>
            <span className="font-headline text-title-md text-slate-900 whitespace-nowrap hidden sm:inline truncate max-w-[180px]">
              {storeName}
            </span>
            <span className="font-headline text-title-md text-slate-900 whitespace-nowrap sm:hidden truncate max-w-[96px]">
              {storeName}
            </span>
          </button>

          <nav aria-label="Navigasi utama" className="hidden md:block shrink-0">
            <div
              role="tablist"
              aria-label="Menu POS"
              className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded border border-slate-200"
            >
              {visibleTabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const TabIcon = tab.id === 'dashboard' ? LayoutDashboard : null;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => onSelectTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-sm font-label text-label-md transition-colors duration-100 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                    }`}
                  >
                    {TabIcon && <TabIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span
                        className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-label-sm tabular-nums ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        {/* Right: PWA Install, Network Sync Status & Cashier Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
            className="inline-flex items-center justify-center w-8 h-8 rounded border border-slate-200 bg-white text-slate-600 hover:text-emerald-700 hover:border-emerald-300 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <PWAInstallButton />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleSimulatedOffline}
              title="Klik untuk simulasi mode Online / Offline"
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full font-label text-label-sm md:text-label-md transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0 ${
                isAmberStatus
                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 md:w-2 md:h-2 rounded-full ${
                  isAmberStatus ? 'bg-amber-600' : 'bg-emerald-600'
                }`}
                aria-hidden="true"
              />
              <span className="hidden lg:inline">{networkLabel}</span>
              <span className="lg:hidden">{mobileNetworkLabel}</span>
            </button>

            {isAmberStatus && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={onManualSync}
                aria-label="Sinkronisasi antrean offline"
                title="Sinkronkan antrean sekarang"
                className="inline-flex items-center justify-center w-8 h-8 rounded bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-600 hover:text-white transition-colors duration-100 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowCashierMenu((prev) => !prev)}
              aria-expanded={showCashierMenu}
              aria-label="Menu akun kasir"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-900 hover:bg-sky-100 transition-colors cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              <span className="font-label text-label-sm md:text-label-md whitespace-nowrap hidden sm:inline max-w-[140px] truncate">
                Kasir: {cashierName}
              </span>
              <span className="font-label text-label-sm whitespace-nowrap sm:hidden max-w-[72px] truncate">
                {cashierName}
              </span>
            </button>

            {showCashierMenu && (
              <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-md shadow-lg z-40 p-1.5 flex flex-col gap-0.5">
                <div className="px-2 py-1.5 border-b border-slate-100 mb-1">
                  <p className="font-label text-label-md text-slate-800 truncate">{cashierName}</p>
                  <p className="font-body text-body-sm text-slate-500 capitalize">
                    {cashierRole === 'admin' ? 'Admin' : 'Kasir'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onChangePin();
                    setShowCashierMenu(false);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded hover:bg-slate-100 font-label text-label-md text-slate-700 cursor-pointer"
                >
                  Ubah PIN Saya
                </button>
                {cashierRole === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenCashierSettings();
                      setShowCashierMenu(false);
                    }}
                    className="w-full text-left px-2 py-1.5 rounded hover:bg-slate-100 font-label text-label-md text-slate-700 flex items-center gap-2 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-slate-500" aria-hidden="true" />
                    Kelola Kasir
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setShowCashierMenu(false);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded hover:bg-red-50 font-label text-label-md text-red-600 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Ganti Kasir / Keluar
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Tab Switcher (Non-sticky, zero overlap on 360px+) */}
      <div className="md:hidden bg-white border-b border-slate-200 px-3 py-1.5">
        <div
          role="tablist"
          aria-label="Menu POS Mobile"
          className="grid gap-1 bg-slate-100 p-1 rounded border border-slate-200"
          style={{ gridTemplateColumns: `repeat(${visibleTabs.length}, minmax(0, 1fr))` }}
        >
          {visibleTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`inline-flex items-center justify-center gap-0.5 px-1 py-1.5 rounded-sm font-label text-label-sm transition-colors duration-100 whitespace-nowrap min-h-[36px] ${
                  isActive
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="truncate">{tab.shortLabel}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-[10px] tabular-nums shrink-0 ${
                      isActive ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
