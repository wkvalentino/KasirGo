import { useLiveQuery } from 'dexie-react-hooks';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CashierView } from './components/CashierView';
import { CatalogManager } from './components/CatalogManager';
import { ReceiptModal } from './components/ReceiptModal';
import { TopNav } from './components/TopNav';
import { TransactionHistory } from './components/TransactionHistory';
import {
  INITIAL_DEMO_CART,
  ensureSeeded,
  formatRp,
  localDb,
  recordOfflineCheckout,
} from './db/localDb';
import { SyncOutcome, useNetworkSync } from './hooks/useNetworkSync';
import {
  CartItem,
  NavTab,
  PaymentMethod,
  TransactionItem,
  TransactionRecord,
} from './types/pos';

const CART_STORAGE_KEY = 'pos_berkah_active_cart_v2';

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return INITIAL_DEMO_CART;
    return JSON.parse(raw) as CartItem[];
  } catch {
    return INITIAL_DEMO_CART;
  }
}

export default function App() {
  const [isDbReady, setIsDbReady] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<NavTab>('kasir');
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [discount, setDiscount] = useState<number>(0);
  const [receiptTransaction, setReceiptTransaction] = useState<TransactionRecord | null>(null);
  const [focusSearchSignal, setFocusSearchSignal] = useState<number>(0);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'warning' } | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'warning' = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  const handleSyncComplete = useCallback(
    (outcome: SyncOutcome) => {
      if (outcome.error) {
        showToast(`Sinkronisasi tertunda: ${outcome.error}`, 'warning');
      } else if (outcome.syncedCount > 0) {
        const modeSuffix = outcome.mode === 'demo' ? ' (Mode Demo Lokal)' : ' ke Supabase';
        showToast(`${outcome.syncedCount} transaksi berhasil disinkronkan${modeSuffix}.`);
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
    void ensureSeeded().then(() => {
      setIsDbReady(true);
    });
  }, []);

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
    setCart([]);
    setDiscount(0);
    showToast('Keranjang direset.');
  }, [showToast]);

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
      const savedTransaction = await recordOfflineCheckout({
        items: trxItems,
        subtotal,
        discount: safeDiscount,
        total,
        payment_method: paymentMethod,
        cash_received: paidAmount,
        change: changeAmount,
        cashier: 'Budi',
      });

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
    [cart, discount, isEffectivelyOnline, scheduleBackgroundSync, showToast]
  );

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
    } else if (res && res.syncedCount === 0) {
      showToast(
        res.mode === 'demo'
          ? 'Semua transaksi sudah tersinkronisasi (Mode Demo Lokal).'
          : 'Semua transaksi sudah tersinkronisasi dengan Supabase.'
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
        onToggleSimulatedOffline={handleToggleOffline}
        onManualSync={() => void handleManualSync()}
      />

      {activeTab === 'kasir' && (
        <CashierView
          cart={cart}
          discount={discount}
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

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[112px] md:top-16 inset-x-3 sm:inset-x-auto sm:right-6 sm:max-w-md z-50 flex items-center gap-gutter-sm bg-light-on-surface text-light-surface-container-lowest px-gutter-md sm:px-gutter-lg py-gutter-sm sm:py-gutter-md rounded-md border border-light-outline-variant shadow-lg"
        >
          {toast.type === 'warning' ? (
            <AlertCircle className="w-5 h-5 text-amber-status shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-brand shrink-0" aria-hidden="true" />
          )}
          <span className="font-label text-label-md md:text-label-lg leading-snug">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
