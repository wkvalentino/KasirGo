import { RefreshCw, Store, User } from 'lucide-react';
import { NavTab } from '../types/pos';
import { PWAInstallButton } from './PWAInstallButton';

interface TopNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isEffectivelyOnline: boolean;
  isCloudConfigured: boolean;
  isSyncing: boolean;
  unsyncedCount: number;
  heldCount: number;
  onToggleSimulatedOffline: () => void;
  onManualSync: () => void;
}

export function TopNav({
  activeTab,
  onSelectTab,
  isEffectivelyOnline,
  isCloudConfigured,
  isSyncing,
  unsyncedCount,
  heldCount,
  onToggleSimulatedOffline,
  onManualSync,
}: TopNavProps) {
  const tabs: { id: NavTab; label: string; shortLabel: string; badge?: number }[] = [
    { id: 'kasir', label: 'Kasir', shortLabel: 'Kasir' },
    { id: 'master', label: 'Master Barang', shortLabel: 'Barang' },
    {
      id: 'riwayat',
      label: 'Riwayat & Laporan',
      shortLabel: 'Riwayat',
      badge: heldCount + unsyncedCount > 0 ? heldCount + unsyncedCount : undefined,
    },
  ];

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
            onClick={() => onSelectTab('kasir')}
            className="flex items-center gap-2 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded cursor-pointer"
          >
            <div className="w-8 h-8 rounded-md bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Store className="w-[18px] h-[18px]" aria-hidden="true" />
            </div>
            <span className="font-headline text-title-md text-slate-900 whitespace-nowrap hidden sm:inline truncate">
              Toko Kelontong Berkah
            </span>
            <span className="font-headline text-title-md text-slate-900 whitespace-nowrap sm:hidden truncate">
              Toko Berkah
            </span>
          </button>

          <nav aria-label="Navigasi utama" className="hidden md:block shrink-0">
            <div
              role="tablist"
              aria-label="Menu POS"
              className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded border border-slate-200"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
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

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-900 shrink-0">
            <User className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
            <span className="font-label text-label-sm md:text-label-md whitespace-nowrap hidden sm:inline">
              Kasir: Budi
            </span>
            <span className="font-label text-label-sm whitespace-nowrap sm:hidden">
              Budi
            </span>
          </div>
        </div>
      </header>

      {/* Mobile Tab Switcher (Non-sticky, zero overlap on 360px+) */}
      <div className="md:hidden bg-white border-b border-slate-200 px-3 py-1.5">
        <div
          role="tablist"
          aria-label="Menu POS Mobile"
          className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded border border-slate-200"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-sm font-label text-label-sm transition-colors duration-100 whitespace-nowrap min-h-[36px] ${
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
