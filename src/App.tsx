import { useLiveQuery } from 'dexie-react-hooks';
import { AlertCircle, CheckCircle2, Info, Undo2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CashierSettingsModal } from './components/CashierSettingsModal';
import { CashierView } from './components/CashierView';
import { CatalogManager } from './components/CatalogManager';
import { DashboardView } from './components/DashboardView';
import { LoginModal } from './components/LoginModal';
import { OnboardingModal, OnboardingSettings } from './components/OnboardingModal';
import { PinSetupModal } from './components/PinSetupModal';
import { ReceiptModal } from './components/ReceiptModal';
import { TopNav } from './components/TopNav';
import { TransactionHistory } from './components/TransactionHistory';
import {
  INITIAL_DEMO_CART,
  authenticateCashier,
  clearDemoData,
  deleteCashier,
  ensureCashierSeed,
  ensureSeeded,
  formatRp,
  isDemoCleared,
  localDb,
  recordOfflineCheckout,
  saveCashier,
  updateCashierPin,
} from './db/localDb';
import { SyncOutcome, useNetworkSync } from './hooks/useNetworkSync';
import {
  CashierRecord,
  CartItem,
  NavTab,
  PaymentMethod,
  TransactionItem,
  TransactionRecord,
} from './types/pos';

const CART_STORAGE_KEY = 'pos_berkah_active_cart_v2';
const SETTINGS_KEY = 'pos_berkah_settings';
const THEME_KEY = 'pos_berkah_theme';
const SESSION_KEY = 'pos_berkah_session_cashier_id';

type ThemeMode = 'light' | 'dark';

interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'warning' | 'info';
  actionLabel?: string;
  onAction?: () => void;
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return isDemoCleared() ? [] : INITIAL_DEMO_CART;
    return JSON.parse(raw) as CartItem[];
  } catch {
    return isDemoCleared() ? [] : INITIAL_DEMO_CART;
  }
}

function loadSettings(): OnboardingSettings {
  const fallback: OnboardingSettings = {
    storeName: 'Toko Kelontong Berkah',
    cashierName: 'Budi',
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OnboardingSettings>;
    return {
      storeName: parsed.storeName?.trim() || fallback.storeName,
      cashierName: parsed.cashierName?.trim() || fallback.cashierName,
    };
  } catch {
    return fallback;
  }
}

function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // Ignore storage / matchMedia errors
  }
  return 'light';
}

export default function App() {
  const [isDbReady, setIsDbReady] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [discount, setDiscount] = useState<number>(0);
  const [receiptTransaction, setReceiptTransaction] = useState<TransactionRecord | null>(null);
  const [focusSearchSignal, setFocusSearchSignal] = useState<number>(0);
  const [settings, setSettings] = useState<OnboardingSettings>(loadSettings);
  const [theme, setTheme] = useState<ThemeMode>(loadTheme);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState<boolean>(false);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SETTINGS_KEY) === null;
    } catch {
      return true;
    }
  });
  const [currentCashier, setCurrentCashier] = useState<CashierRecord | null>(null);
  const [showLogin, setShowLogin] = useState<boolean>(false);
  const [showPinSetup, setShowPinSetup] = useState<boolean>(false);
  const [showCashierSettings, setShowCashierSettings] = useState<boolean>(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      type: 'success' | 'warning' | 'info' = 'success',
      action?: { label: string; onClick: () => void }
    ) => {
      const id = crypto.randomUUID();
      setToasts((prev) =>
        [
          ...prev,
          { id, message, type, actionLabel: action?.label, onAction: action?.onClick },
        ].slice(-3)
      );
      const timer = window.setTimeout(() => dismissToast(id), action ? 5000 : 3500);
      toastTimersRef.current.set(id, timer);
      return id;
    },
    [dismissToast]
  );

  const handleSyncComplete = useCallback(
    (outcome: SyncOutcome) => {
      if (outcome.error) {
        showToast(`Sinkronisasi tertunda: ${outcome.error}`, 'warning');
        return;
      }
      const parts: string[] = [];
      if (outcome.syncedCount > 0) parts.push(`${outcome.syncedCount} transaksi`);
      if (outcome.pushedCount > 0) parts.push(`${outcome.pushedCount} produk dikirim`);
      if (outcome.updatedCount > 0) parts.push(`${outcome.updatedCount} produk diperbarui`);
      if (parts.length > 0) {
        const modeSuffix = outcome.mode === 'demo' ? ' (Mode Demo Lokal)' : '';
        showToast(`Sinkronisasi berhasil: ${parts.join(', ')}${modeSuffix}.`);
      }
    },
    [showToast]
  );

  const {
    isEffectivelyOnline,
    isSimulatedOffline,
    isSyncing,
    isCloudConfigured,
    toggleSimulatedOffline,
    triggerManualSync,
    scheduleBackgroundSync,
  } = useNetworkSync(handleSyncComplete);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await ensureSeeded();
      await ensureCashierSeed(loadSettings().cashierName);

      let restored: CashierRecord | null = null;
      try {
        const savedId = localStorage.getItem(SESSION_KEY);
        if (savedId) restored = (await localDb.cashiers.get(savedId)) || null;
      } catch {
        // Ignore storage errors
      }

      if (cancelled) return;
      if (restored) {
        setCurrentCashier(restored);
        if (restored.must_change_pin) setShowPinSetup(true);
      } else {
        setShowLogin(true);
      }
      setIsDbReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(
    () => () => {
      toastTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      toastTimersRef.current.clear();
    },
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const unsyncedCount = useLiveQuery(
    () => localDb.transactions.where('status').equals('UNSYNCED').count(),
    [],
    0
  );
  const heldCount = useLiveQuery(() => localDb.heldCarts.count(), [], 0);
  const cashiers = useLiveQuery(
    () => localDb.cashiers.toArray(),
    [],
    [] as CashierRecord[]
  );
  const demoDataCount = useLiveQuery(async () => {
    const [products, transactions] = await Promise.all([
      localDb.products.filter((row) => row.is_demo === true).count(),
      localDb.transactions.filter((row) => row.is_demo === true).count(),
    ]);
    return products + transactions;
  }, [], 0);
  const showDemoBanner = !demoBannerDismissed && !isDemoCleared() && demoDataCount > 0;

  const activeCashierName = currentCashier?.name || settings.cashierName;
  const canManageMaster = currentCashier?.role === 'admin';
  const canManageData = canManageMaster;

  useEffect(() => {
    if (activeTab === 'master' && !canManageMaster) setActiveTab('dashboard');
  }, [activeTab, canManageMaster]);

  const handleAddToCart = useCallback((productId: string, unitId: string) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product_id === productId && i.unit_id === unitId);
      if (idx !== -1) {
        return prev.map((item, i) => (i === idx ? { ...item, qty: item.qty + 1 } : item));
      }
      return [{ product_id: productId, unit_id: unitId, qty: 1 }, ...prev];
    });
  }, []);

  const handleUpdateCartQty = useCallback((index: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item, idx) => (idx === index ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  }, []);

  const handleChangeCartUnit = useCallback((index: number, nextUnitId: string) => {
    setCart((prev) => {
      const target = prev[index];
      if (!target) return prev;
      const existingIdx = prev.findIndex(
        (item, idx) =>
          idx !== index && item.product_id === target.product_id && item.unit_id === nextUnitId
      );
      if (existingIdx !== -1) {
        return prev
          .map((item, idx) =>
            idx === existingIdx ? { ...item, qty: item.qty + target.qty } : item
          )
          .filter((_, idx) => idx !== index);
      }
      return prev.map((item, idx) => (idx === index ? { ...item, unit_id: nextUnitId } : item));
    });
  }, []);

  const handleHoldCart = useCallback(async () => {
    if (cart.length === 0) {
      showToast('Keranjang masih kosong untuk ditahan.', 'warning');
      return;
    }
    const existingCount = await localDb.heldCarts.count();
    await localDb.heldCarts.put({
      id: `hold-${crypto.randomUUID()}`,
      created_at: new Date().toISOString(),
      label: `Pelanggan #${existingCount + 1}`,
      items: cart,
      discount,
    });
    setCart([]);
    setDiscount(0);
    showToast('Keranjang ditahan ke daftar antrean.');
  }, [cart, discount, showToast]);

  const handleResumeHeldCart = useCallback(
    async (heldId: string) => {
      const held = await localDb.heldCarts.get(heldId);
      if (!held) return;
      setCart(held.items);
      setDiscount(held.discount);
      await localDb.heldCarts.delete(heldId);
      setActiveTab('kasir');
      showToast(`${held.label} dimuat kembali ke keranjang.`);
    },
    [showToast]
  );

  const handleDeleteHeldCart = useCallback(
    async (heldId: string) => {
      await localDb.heldCarts.delete(heldId);
      showToast('Keranjang ditahan dihapus.');
    },
    [showToast]
  );

  const handleResetCart = useCallback(() => {
    const previousCart = cart;
    const previousDiscount = discount;
    if (previousCart.length === 0) return;
    setCart([]);
    setDiscount(0);
    showToast('Keranjang dikosongkan.', 'success', {
      label: 'Urungkan',
      onClick: () => {
        setCart(previousCart);
        setDiscount(previousDiscount);
        showToast('Keranjang dikembalikan.', 'info');
      },
    });
  }, [cart, discount, showToast]);

  const handleCheckout = useCallback(
    async ({
      paymentMethod,
      cashReceived,
    }: {
      paymentMethod: PaymentMethod;
      cashReceived: number;
    }): Promise<boolean> => {
      if (cart.length === 0) {
        showToast('Keranjang masih kosong.', 'warning');
        return false;
      }

      if (paymentMethod === 'qris' && !isEffectivelyOnline) {
        showToast('QRIS Dinamis nonaktif saat offline. Gunakan Tunai.', 'warning');
        return false;
      }

      const unitIds = cart.map((c) => c.unit_id);
      const catalogUnits = await localDb.catalog.where('unit_id').anyOf(unitIds).toArray();
      const unitMap = new Map(catalogUnits.map((u) => [u.unit_id, u]));

      const trxItems: TransactionItem[] = [];
      let subtotal = 0;

      for (const item of cart) {
        const unit = unitMap.get(item.unit_id);
        if (!unit) continue;
        const lineTotal = unit.price * item.qty;
        subtotal += lineTotal;
        trxItems.push({
          product_id: unit.product_id,
          unit_id: unit.unit_id,
          name: unit.product_name,
          unit_name: unit.unit_name,
          conversion_rate: unit.conversion_rate,
          price: unit.price,
          qty: item.qty,
          line_total: lineTotal,
        });
      }

      if (trxItems.length === 0) {
        showToast('Data barang tidak ditemukan di katalog lokal.', 'warning');
        return false;
      }

      const safeDiscount = Math.min(Math.max(0, discount), subtotal);
      const total = Math.max(0, subtotal - safeDiscount);

      if (paymentMethod === 'tunai' && cashReceived < total) {
        showToast(`Tunai diterima kurang ${formatRp(total - cashReceived)}.`, 'warning');
        return false;
      }

      const paidAmount = paymentMethod === 'tunai' ? cashReceived : total;
      const changeAmount = paymentMethod === 'tunai' ? Math.max(0, cashReceived - total) : 0;

      // Offline-First Write Path: ALWAYS save locally as UNSYNCED + atomic stock deduction first
      let savedTransaction: TransactionRecord;
      try {
        savedTransaction = await recordOfflineCheckout({
          items: trxItems,
          subtotal,
          discount: safeDiscount,
          total,
          payment_method: paymentMethod,
          cash_received: paidAmount,
          change: changeAmount,
          cashier: activeCashierName,
        });
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : 'Gagal menyimpan transaksi. Coba lagi.',
          'warning'
        );
        return false;
      }

      setCart([]);
      setDiscount(0);
      setReceiptTransaction(savedTransaction);

      if (isEffectivelyOnline) {
        scheduleBackgroundSync();
        showToast(`Pembayaran ${formatRp(total)} berhasil — Struk 58mm siap cetak.`);
      } else {
        showToast(
          `Transaksi ${formatRp(total)} disimpan offline (UNSYNCED).`,
          'warning'
        );
      }

      return true;
    },
    [activeCashierName, cart, discount, isEffectivelyOnline, scheduleBackgroundSync, showToast]
  );

  const handleSaveOnboarding = useCallback(
    async (next: OnboardingSettings) => {
      setSettings(next);
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
        const existing = await localDb.cashiers.toArray();
        const primary = existing.find((c) => c.role === 'admin') || existing[0];
        if (primary && primary.name !== next.cashierName) {
          const renamed = await saveCashier({
            id: primary.id,
            name: next.cashierName,
            role: primary.role,
          });
          setCurrentCashier((prev) => (prev?.id === renamed.id ? renamed : prev));
        }
      } catch {
        // Ignore storage / database errors; onboarding tetap bisa ditutup.
      }
      setShowOnboarding(false);
      showToast(`Siap, ${next.cashierName}. Masuk dengan PIN untuk mulai berjualan.`);
    },
    [showToast]
  );

  const handleLogin = useCallback(
    async (identifier: string, pin: string): Promise<boolean> => {
      const matched = await authenticateCashier(identifier, pin);
      if (!matched) return false;
      setCurrentCashier(matched);
      setShowLogin(false);
      try {
        localStorage.setItem(SESSION_KEY, matched.id);
      } catch {
        // Ignore storage errors
      }
      showToast(`Selamat datang, ${matched.name}.`);
      if (matched.must_change_pin) setShowPinSetup(true);
      return true;
    },
    [showToast]
  );

  const handleSavePin = useCallback(
    async (pin: string) => {
      if (!currentCashier) return;
      const updated = await updateCashierPin(currentCashier.id, pin);
      setCurrentCashier(updated);
      setShowPinSetup(false);
      showToast('PIN berhasil diperbarui.');
    },
    [currentCashier, showToast]
  );

  const handleLogout = useCallback(() => {
    setCurrentCashier(null);
    setShowLogin(true);
    setShowPinSetup(false);
    setShowCashierSettings(false);
    setActiveTab('dashboard');
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    showToast('Kasir diganti. Silakan masuk lagi.', 'info');
  }, [showToast]);

  const handleSaveCashier = useCallback(
    async (input: { id?: string | null; name: string; pin?: string; role: CashierRecord['role'] }) => {
      await saveCashier(input);
      showToast(`Kasir ${input.name.trim()} ditambahkan.`);
    },
    [showToast]
  );

  const handleDeleteCashier = useCallback(
    async (id: string) => {
      const target = cashiers.find((c) => c.id === id);
      if (!target) return;
      if (!window.confirm(`Hapus kasir "${target.name}"?`)) return;
      await deleteCashier(id);
      showToast(`Kasir ${target.name} dihapus.`);
    },
    [cashiers, showToast]
  );

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleClearDemo = useCallback(async () => {
    const confirmed = window.confirm(
      'Hapus semua produk dan transaksi contoh? Data yang Anda buat sendiri tetap aman.'
    );
    if (!confirmed) return;
    await clearDemoData();
    setCart([]);
    setDiscount(0);
    showToast('Data contoh dihapus. Katalog siap diisi barang asli Anda.');
  }, [showToast]);

  const handleToggleOffline = useCallback(() => {
    const nextOffline = !isSimulatedOffline;
    toggleSimulatedOffline();
    if (nextOffline) {
      showToast('Mode Offline aktif — transaksi masuk antrean UNSYNCED.', 'warning');
    } else {
      showToast('Koneksi Online dipulihkan — menyinkronkan antrean...');
    }
  }, [isSimulatedOffline, showToast, toggleSimulatedOffline]);

  const handleManualSync = useCallback(async () => {
    const res = await triggerManualSync();
    if (res?.error) {
      showToast(res.error, 'warning');
      return;
    }
    if (!res) return;
    const parts: string[] = [];
    if (res.syncedCount > 0) parts.push(`${res.syncedCount} transaksi`);
    if (res.pushedCount > 0) parts.push(`${res.pushedCount} produk dikirim`);
    if (res.updatedCount > 0) parts.push(`${res.updatedCount} produk diperbarui`);
    if (parts.length > 0) {
      const modeSuffix = res.mode === 'demo' ? ' (Mode Demo Lokal)' : '';
      showToast(`Sinkronisasi berhasil: ${parts.join(', ')}${modeSuffix}.`);
    } else {
      showToast(
        res.mode === 'demo'
          ? 'Tidak ada perubahan untuk disinkronkan (Mode Demo Lokal).'
          : 'Tidak ada perubahan untuk disinkronkan dengan Supabase.'
      );
    }
  }, [showToast, triggerManualSync]);

  if (!isDbReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface font-body">
        <p className="font-title text-title-md text-light-on-surface-variant">
          Memuat katalog lokal IndexedDB...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isEffectivelyOnline={isEffectivelyOnline}
        isCloudConfigured={isCloudConfigured}
        isSyncing={isSyncing}
        unsyncedCount={unsyncedCount}
        heldCount={heldCount}
        storeName={settings.storeName}
        cashierName={activeCashierName}
        cashierRole={currentCashier?.role || 'kasir'}
        canManageMaster={canManageMaster}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onToggleSimulatedOffline={handleToggleOffline}
        onManualSync={() => void handleManualSync()}
        onLogout={handleLogout}
        onOpenCashierSettings={() => setShowCashierSettings(true)}
        onChangePin={() => setShowPinSetup(true)}
      />

      {showDemoBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border-b border-amber-200 px-3 sm:px-gutter-lg py-2 text-amber-900">
          <div className="flex items-center gap-2 min-w-0">
            <Info className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            <p className="font-body text-body-sm leading-snug">
              <span className="font-label text-label-md">Mode Demo</span> — berisi produk &amp;
              transaksi contoh. Hapus sebelum dipakai untuk penjualan asli.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleClearDemo()}
              className="px-2.5 py-1 rounded bg-amber-600 text-white font-label text-label-sm hover:bg-amber-700 transition-colors cursor-pointer"
            >
              Hapus data contoh
            </button>
            <button
              type="button"
              onClick={() => setDemoBannerDismissed(true)}
              aria-label="Tutup pemberitahuan demo"
              className="w-7 h-7 rounded flex items-center justify-center hover:bg-amber-100 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <DashboardView
          onNavigate={setActiveTab}
          unsyncedCount={unsyncedCount}
          heldCount={heldCount}
          storeName={settings.storeName}
          cashierName={activeCashierName}
          canManageMaster={canManageMaster}
        />
      )}

      {activeTab === 'kasir' && (
        <CashierView
          cart={cart}
          discount={discount}
          storeName={settings.storeName}
          isEffectivelyOnline={isEffectivelyOnline}
          isModalOpen={Boolean(receiptTransaction)}
          focusSearchSignal={focusSearchSignal}
          onAddToCart={handleAddToCart}
          onUpdateCartQty={handleUpdateCartQty}
          onChangeCartUnit={handleChangeCartUnit}
          onSetDiscount={setDiscount}
          onHoldCart={() => void handleHoldCart()}
          onResumeHeldCart={(id) => void handleResumeHeldCart(id)}
          onResetCart={handleResetCart}
          onCheckout={handleCheckout}
        />
      )}

      {activeTab === 'master' && (
        <CatalogManager
          onNotify={showToast}
          onProductDeleted={(productId) => {
            setCart((prev) => prev.filter((item) => item.product_id !== productId));
          }}
        />
      )}

      {activeTab === 'riwayat' && (
        <TransactionHistory
          isSyncing={isSyncing}
          canManageData={canManageData}
          onNotify={showToast}
          onInspectReceipt={setReceiptTransaction}
          onResumeHeldCart={(id) => void handleResumeHeldCart(id)}
          onDeleteHeldCart={(id) => void handleDeleteHeldCart(id)}
          onSyncNow={() => void handleManualSync()}
        />
      )}

      <ReceiptModal
        transaction={receiptTransaction}
        onClose={() => {
          setReceiptTransaction(null);
          setFocusSearchSignal((n) => n + 1);
        }}
      />

      <OnboardingModal
        isOpen={showOnboarding}
        initialSettings={settings}
        onSave={(next) => void handleSaveOnboarding(next)}
      />

      {showLogin && !showOnboarding && !currentCashier && (
        <LoginModal
          cashiers={cashiers}
          defaultName={activeCashierName}
          onLogin={handleLogin}
        />
      )}

      {showPinSetup && currentCashier && (
        <PinSetupModal cashierName={currentCashier.name} onSave={handleSavePin} />
      )}

      {showCashierSettings && currentCashier?.role === 'admin' && (
        <CashierSettingsModal
          cashiers={cashiers}
          currentCashier={currentCashier}
          onClose={() => setShowCashierSettings(false)}
          onSaveCashier={handleSaveCashier}
          onDeleteCashier={handleDeleteCashier}
          onChangeOwnPin={handleSavePin}
        />
      )}

      {/* Toast stack dengan aksi Urungkan */}
      <div
        role="region"
        aria-label="Notifikasi"
        className="fixed top-[112px] md:top-16 inset-x-3 sm:inset-x-auto sm:right-6 z-50 flex flex-col gap-2 sm:max-w-md pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className="pointer-events-auto flex items-start gap-gutter-sm bg-slate-900 text-white px-gutter-md sm:px-gutter-lg py-gutter-sm sm:py-gutter-md rounded-md border border-white/10 shadow-lg"
          >
            {toast.type === 'warning' ? (
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            ) : toast.type === 'info' ? (
              <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span className="font-label text-label-md md:text-label-lg leading-snug flex-1">
              {toast.message}
            </span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  dismissToast(toast.id);
                }}
                className="inline-flex items-center gap-1 font-label text-label-sm text-emerald-300 hover:text-emerald-200 whitespace-nowrap cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="text-white/60 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
