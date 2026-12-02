import { useLiveQuery } from 'dexie-react-hooks';
import {
  Banknote,
  Camera,
  Minus,
  PauseCircle,
  Plus,
  PlusCircle,
  QrCode,
  ReceiptText,
  ScanBarcode,
  ShoppingBasket,
  ShoppingCart,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, formatDots, formatRp, localDb } from '../db/localDb';
import {
  CartItem,
  CatalogUnitRecord,
  HeldCartRecord,
  PaymentMethod,
} from '../types/pos';
import { CATEGORY_STYLES, STORE_HERO_BANNER } from '../utils/categoryTheme';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { QrisQrGraphic } from './QrisBadge';

interface CashierViewProps {
  cart: CartItem[];
  discount: number;
  storeName: string;
  isEffectivelyOnline: boolean;
  isModalOpen: boolean;
  focusSearchSignal: number;
  onAddToCart: (productId: string, unitId: string) => void;
  onUpdateCartQty: (index: number, delta: number) => void;
  onChangeCartUnit: (index: number, nextUnitId: string) => void;
  onSetDiscount: (discount: number) => void;
  onHoldCart: () => void;
  onResumeHeldCart: (heldId: string) => void;
  onResetCart: () => void;
  onCheckout: (params: {
    paymentMethod: PaymentMethod;
    cashReceived: number;
  }) => Promise<boolean>;
}

export function CashierView({
  cart,
  discount,
  storeName,
  isEffectivelyOnline,
  isModalOpen,
  focusSearchSignal,
  onAddToCart,
  onUpdateCartQty,
  onChangeCartUnit,
  onSetDiscount,
  onHoldCart,
  onResumeHeldCart,
  onResetCart,
  onCheckout,
}: CashierViewProps) {
  const catalogRows = useLiveQuery(
    () => localDb.catalog.filter((r) => r.is_deleted !== true).toArray(),
    [],
    [] as CatalogUnitRecord[]
  );
  const heldCarts = useLiveQuery(
    () => localDb.heldCarts.orderBy('created_at').reverse().toArray(),
    [],
    [] as HeldCartRecord[]
  );

  const [activeCategory, setActiveCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [cashReceived, setCashReceived] = useState<number>(150000);
  const [selectedDenom, setSelectedDenom] = useState<string>('custom');
  const [isEditingDiscount, setIsEditingDiscount] = useState<boolean>(false);
  const [discountInput, setDiscountInput] = useState<string>('');
  const [showHeldMenu, setShowHeldMenu] = useState<boolean>(false);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState<boolean>(false);
  const [isCameraOpen, setIsCameraOpen] = useState<boolean>(false);
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const cashInputRef = useRef<HTMLInputElement>(null);
  const mobileCashInputRef = useRef<HTMLInputElement>(null);

  const { primaryUnits, unitsByProduct, unitById, unitByBarcode } = useMemo(() => {
    const byProd = new Map<string, CatalogUnitRecord[]>();
    const byId = new Map<string, CatalogUnitRecord>();
    const byBarcode = new Map<string, CatalogUnitRecord>();
    const primaries: CatalogUnitRecord[] = [];

    for (const row of catalogRows) {
      byId.set(row.unit_id, row);
      if (row.barcode) {
        byBarcode.set(row.barcode.trim(), row);
      }
      const list = byProd.get(row.product_id) || [];
      list.push(row);
      byProd.set(row.product_id, list);
      if (row.is_primary) {
        primaries.push(row);
      }
    }

    for (const [prodId, list] of byProd.entries()) {
      list.sort((a, b) => a.conversion_rate - b.conversion_rate);
      if (!primaries.some((p) => p.product_id === prodId) && list[0]) {
        primaries.push(list[0]);
      }
    }

    primaries.sort((a, b) => a.product_name.localeCompare(b.product_name, 'id'));
    return {
      primaryUnits: primaries,
      unitsByProduct: byProd,
      unitById: byId,
      unitByBarcode: byBarcode,
    };
  }, [catalogRows]);

  useEffect(() => {
    if (!isEffectivelyOnline && paymentMethod === 'qris') {
      setPaymentMethod('tunai');
    }
  }, [isEffectivelyOnline, paymentMethod]);

  useEffect(() => {
    if (!isModalOpen && !isCameraOpen) {
      const t = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(t);
    }
  }, [focusSearchSignal, isModalOpen, isCameraOpen]);

  useEffect(() => {
    setDiscountInput(discount > 0 ? formatDots(discount) : '');
  }, [discount]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen || isCameraOpen) return;

      if (e.key === 'F2') {
        e.preventDefault();
        setIsMobileSheetOpen(false);
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === 'F8') {
        e.preventDefault();
        setPaymentMethod('tunai');
        if (window.innerWidth < 1024) {
          setIsMobileSheetOpen(true);
          window.setTimeout(() => {
            mobileCashInputRef.current?.focus();
            mobileCashInputRef.current?.select();
          }, 60);
        } else {
          window.setTimeout(() => {
            cashInputRef.current?.focus();
            cashInputRef.current?.select();
          }, 20);
        }
      } else if (e.key === 'Escape' && isMobileSheetOpen) {
        e.preventDefault();
        setIsMobileSheetOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCameraOpen, isMobileSheetOpen, isModalOpen]);

  const q = searchQuery.trim().toLowerCase();
  const filteredProducts = useMemo(() => {
    return primaryUnits.filter((primary) => {
      const matchCat = activeCategory === 'Semua' || primary.category === activeCategory;
      if (!matchCat) return false;
      if (!q) return true;
      if (primary.product_name.toLowerCase().includes(q)) return true;
      const units = unitsByProduct.get(primary.product_id) || [primary];
      return units.some((u) => u.barcode.toLowerCase().includes(q));
    });
  }, [activeCategory, primaryUnits, q, unitsByProduct]);

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = cart.reduce((sum, item) => {
    const unit = unitById.get(item.unit_id);
    if (!unit) return sum;
    return sum + unit.price * item.qty;
  }, 0);
  const safeDiscount = Math.min(Math.max(0, discount), subtotal);
  const total = Math.max(0, subtotal - safeDiscount);
  const diff = cashReceived - total;

  const cartBaseUsedByProduct = useMemo(() => {
    const usage = new Map<string, number>();
    for (const item of cart) {
      const unit = unitById.get(item.unit_id);
      if (!unit) continue;
      usage.set(
        unit.product_id,
        (usage.get(unit.product_id) || 0) + item.qty * unit.conversion_rate
      );
    }
    return usage;
  }, [cart, unitById]);

  const remainingForUnit = useCallback(
    (unit: CatalogUnitRecord) => {
      const used = cartBaseUsedByProduct.get(unit.product_id) || 0;
      return Math.max(0, unit.stock_in_base_unit - used);
    },
    [cartBaseUsedByProduct]
  );

  const canAddUnit = useCallback(
    (unit: CatalogUnitRecord) => remainingForUnit(unit) >= unit.conversion_rate,
    [remainingForUnit]
  );

  const processScannedBarcode = useCallback(
    (rawBarcode: string): boolean => {
      const code = rawBarcode.trim();
      if (!code) return false;
      const matched = unitByBarcode.get(code);
      if (matched) {
        if (!canAddUnit(matched)) {
          setScanFeedback(
            `Stok ${matched.product_name} tidak cukup untuk 1 ${matched.unit_name}.`
          );
          window.setTimeout(() => setScanFeedback(null), 3000);
          return false;
        }
        onAddToCart(matched.product_id, matched.unit_id);
        setSearchQuery('');
        setScanFeedback(null);
        return true;
      }
      setScanFeedback(`Barcode "${code}" tidak ditemukan di katalog lokal.`);
      window.setTimeout(() => setScanFeedback(null), 3000);
      return false;
    },
    [canAddUnit, onAddToCart, unitByBarcode]
  );

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      e.preventDefault();
      const matched = processScannedBarcode(searchQuery);
      if (!matched && filteredProducts.length === 1) {
        const single = filteredProducts[0];
        if (!canAddUnit(single)) {
          setScanFeedback(`Stok ${single.product_name} tidak cukup untuk 1 ${single.unit_name}.`);
          window.setTimeout(() => setScanFeedback(null), 3000);
          return;
        }
        onAddToCart(single.product_id, single.unit_id);
        setSearchQuery('');
        setScanFeedback(null);
      }
    }
  };

  const handleDenomClick = (key: string, amount: number) => {
    setSelectedDenom(key);
    setCashReceived(amount);
  };

  const handleCashInputChange = (value: string) => {
    const digits = value.replace(/\D/g, '');
    const numeric = digits ? parseInt(digits, 10) : 0;
    setSelectedDenom('custom');
    setCashReceived(numeric);
  };

  const handleDiscountSave = () => {
    const digits = discountInput.replace(/\D/g, '');
    const numeric = digits ? parseInt(digits, 10) : 0;
    onSetDiscount(numeric);
    setIsEditingDiscount(false);
  };

  const handleCompletePayment = async () => {
    const effectiveMethod: PaymentMethod = isEffectivelyOnline ? paymentMethod : 'tunai';
    const ok = await onCheckout({
      paymentMethod: effectiveMethod,
      cashReceived,
    });
    if (ok) {
      setIsMobileSheetOpen(false);
      setCashReceived(0);
      setSelectedDenom('custom');
    }
  };

  const handleResetClick = () => {
    if (cart.length === 0) return;
    if (window.confirm('Kosongkan keranjang sekarang?')) {
      onResetCart();
    }
  };

  const renderPaymentPanel = (isMobile: boolean) => (
    <div className="flex flex-col gap-2.5 sm:gap-gutter-md">
      {/* Subtotal, Diskon, Total */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-slate-600">
          <span className="font-body text-body-sm sm:text-body-md">Subtotal</span>
          <span className="font-body text-body-sm sm:text-body-md tabular-nums">
            {formatRp(subtotal)}
          </span>
        </div>

        <div className="flex items-center justify-between text-slate-600">
          <div className="flex items-center gap-gutter-xs">
            <span className="font-body text-body-sm sm:text-body-md">Diskon</span>
            {!isEditingDiscount && (
              <button
                type="button"
                onClick={() => setIsEditingDiscount(true)}
                className="font-label text-label-sm text-emerald-700 hover:underline cursor-pointer"
              >
                {safeDiscount > 0 ? 'Ubah' : '+ Tambah'}
              </button>
            )}
          </div>

          {isEditingDiscount ? (
            <div className="flex items-center gap-1">
              <span className="font-body text-body-sm text-slate-500">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                value={discountInput}
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, '');
                  setDiscountInput(d ? formatDots(parseInt(d, 10)) : '');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleDiscountSave();
                  if (e.key === 'Escape') setIsEditingDiscount(false);
                }}
                placeholder="0"
                className="w-24 rounded-sm border border-emerald-600 bg-white px-2 py-0.5 text-right font-body text-body-sm text-slate-900 tabular-nums focus:outline-none"
              />
              <button
                type="button"
                onClick={handleDiscountSave}
                className="px-2 py-0.5 rounded-sm bg-emerald-600 text-white font-label text-label-sm cursor-pointer"
              >
                OK
              </button>
            </div>
          ) : (
            <span className="font-body text-body-sm sm:text-body-md tabular-nums">
              {safeDiscount > 0 ? `-${formatRp(safeDiscount)}` : formatRp(0)}
            </span>
          )}
        </div>

        <div className="flex items-baseline justify-between pt-2 mt-1 border-t border-slate-200">
          <span className="font-headline text-title-md text-slate-900">Total</span>
          <span className="font-headline text-headline-md sm:text-headline-lg text-emerald-700 tabular-nums">
            {formatRp(total)}
          </span>
        </div>
      </div>

      {/* Payment Method Toggle */}
      <div className="flex flex-col gap-1.5">
        <div
          role="tablist"
          aria-label="Metode pembayaran"
          className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded border border-slate-200"
        >
          <button
            role="tab"
            type="button"
            aria-selected={paymentMethod === 'tunai'}
            onClick={() => setPaymentMethod('tunai')}
            className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm font-label text-label-md transition-colors duration-100 cursor-pointer whitespace-nowrap ${
              paymentMethod === 'tunai'
                ? 'bg-white text-emerald-700 border border-slate-200 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Banknote className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Tunai (Cash)</span>
          </button>

          <button
            role="tab"
            type="button"
            disabled={!isEffectivelyOnline}
            aria-selected={paymentMethod === 'qris'}
            aria-disabled={!isEffectivelyOnline}
            title={
              isEffectivelyOnline
                ? 'Pembayaran QRIS Dinamis'
                : 'QRIS Dinamis dinonaktifkan saat mode offline'
            }
            onClick={() => {
              if (isEffectivelyOnline) setPaymentMethod('qris');
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm font-label text-label-md transition-colors duration-100 whitespace-nowrap ${
              !isEffectivelyOnline
                ? 'text-slate-400 bg-slate-100 opacity-60 cursor-not-allowed'
                : paymentMethod === 'qris'
                  ? 'bg-white text-sky-700 border border-sky-200 shadow-2xs cursor-pointer'
                  : 'text-slate-600 hover:text-slate-900 cursor-pointer'
            }`}
          >
            <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>QRIS {!isEffectivelyOnline ? '(Offline)' : ''}</span>
          </button>
        </div>

        {!isEffectivelyOnline && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-100 text-amber-900 font-body text-body-sm">
            <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>QRIS nonaktif saat offline. Transaksi tunai tetap jalan lokal.</span>
          </div>
        )}
      </div>

      {/* Cash Panel */}
      {paymentMethod === 'tunai' ? (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-5 gap-1">
            {[
              { key: 'exact', label: 'Pas', amount: total },
              { key: '10000', label: '10rb', amount: 10000 },
              { key: '20000', label: '20rb', amount: 20000 },
              { key: '50000', label: '50rb', amount: 50000 },
              { key: '100000', label: '100rb', amount: 100000 },
            ].map((denom) => {
              const isActive =
                selectedDenom === denom.key ||
                (denom.key !== 'exact' &&
                  cashReceived === denom.amount &&
                  selectedDenom !== 'exact');
              return (
                <button
                  key={denom.key}
                  type="button"
                  onClick={() => handleDenomClick(denom.key, denom.amount)}
                  className={`px-1 py-1.5 rounded font-label text-label-sm tabular-nums transition-colors duration-100 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-emerald-100 text-emerald-900 border border-emerald-500'
                      : 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-200'
                  }`}
                >
                  {denom.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded px-3 py-2 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20">
            <label
              htmlFor={isMobile ? 'mob-cash-received-input' : 'cash-received-input'}
              className="font-label text-label-md text-slate-600 shrink-0 flex items-center gap-1.5"
            >
              <span>Tunai</span>
              {!isMobile && (
                <span className="px-1 py-0.5 rounded-sm bg-slate-100 border border-slate-200 font-mono text-[10px] text-slate-600">
                  F8
                </span>
              )}
            </label>
            <div className="flex items-center gap-1 min-w-0">
              <span className="font-label text-label-md text-slate-400">Rp</span>
              <input
                ref={isMobile ? mobileCashInputRef : cashInputRef}
                id={isMobile ? 'mob-cash-received-input' : 'cash-received-input'}
                type="text"
                inputMode="numeric"
                value={cashReceived > 0 ? formatDots(cashReceived) : ''}
                onChange={(e) => handleCashInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCompletePayment();
                  }
                }}
                placeholder="0"
                className="w-24 sm:w-28 border-0 bg-transparent p-0 text-right font-headline text-title-md text-slate-900 tabular-nums focus:outline-none focus:ring-0"
              />
            </div>
          </div>

          <div className="flex items-center justify-between px-1">
            <span className="font-label text-label-md text-slate-600">Kembalian:</span>
            <span
              className={`font-headline text-headline-md tabular-nums ${
                diff >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {diff >= 0 ? formatRp(diff) : `Kurang ${formatRp(Math.abs(diff))}`}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 bg-sky-50 border border-sky-200 rounded p-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded bg-white border border-sky-200 flex items-center justify-center shrink-0 p-1">
              <QrisQrGraphic size={34} />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-slate-900 truncate">
                QRIS Dinamis Siap
              </span>
              <span className="font-body text-body-sm text-slate-600 truncate">
                Scan senilai {formatRp(total)}
              </span>
            </div>
          </div>
          <span className="font-label text-label-sm text-sky-700 shrink-0">Online</span>
        </div>
      )}

      <button
        type="button"
        onClick={() => void handleCompletePayment()}
        className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded font-label text-label-lg transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 cursor-pointer min-h-[44px]"
      >
        <ReceiptText className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span>Bayar &amp; Cetak Struk 58mm</span>
      </button>
    </div>
  );

  const renderCartItems = (isMobile: boolean) => {
    if (cart.length === 0) {
      return (
        <div className="py-10 px-4 text-center flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <ShoppingBasket className="w-8 h-8 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="font-body text-body-md text-slate-600 max-w-xs">
            Keranjang masih kosong. Scan barcode [F2] atau ketuk barang di daftar produk.
          </p>
        </div>
      );
    }

    return cart.map((item, idx) => {
      const currentUnit = unitById.get(item.unit_id);
      const productUnits = unitsByProduct.get(item.product_id) || [];
      if (!currentUnit) return null;
      const rowTotal = currentUnit.price * item.qty;
      const catStyle = CATEGORY_STYLES[currentUnit.category];
      const otherBaseUsedForProduct =
        (cartBaseUsedByProduct.get(item.product_id) || 0) -
        item.qty * currentUnit.conversion_rate;
      const availableForThisRow = currentUnit.stock_in_base_unit - otherBaseUsedForProduct;
      const canIncrease = availableForThisRow >= currentUnit.conversion_rate;

      return (
        <div
          key={`${item.product_id}-${item.unit_id}-${idx}`}
          className="py-3 flex flex-col gap-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${catStyle.accentBar}`}
                aria-hidden="true"
              />
              <p className="font-title text-title-md text-slate-900 leading-snug truncate">
                {currentUnit.product_name}
              </p>
            </div>
            <span className="font-headline text-title-md text-slate-900 tabular-nums shrink-0">
              {formatRp(rowTotal)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <select
                value={item.unit_id}
                onChange={(e) => onChangeCartUnit(idx, e.target.value)}
                aria-label={`Satuan ${currentUnit.product_name}`}
                className="rounded-full border border-slate-200 bg-slate-50 py-0.5 pl-2.5 pr-6 font-label text-label-sm text-slate-800 focus:border-emerald-600 focus:outline-none cursor-pointer"
              >
                {productUnits.map((u) => {
                  const fits =
                    otherBaseUsedForProduct + item.qty * u.conversion_rate <=
                    u.stock_in_base_unit;
                  return (
                    <option key={u.unit_id} value={u.unit_id} disabled={!fits}>
                      {u.unit_name}
                      {fits ? '' : ' (stok kurang)'}
                    </option>
                  );
                })}
              </select>
              <span className="font-body text-body-sm text-slate-500 tabular-nums whitespace-nowrap">
                @ {formatRp(currentUnit.price)}
              </span>
            </div>

            <div className="inline-flex items-center border border-slate-200 rounded bg-white shrink-0">
              <button
                type="button"
                onClick={() => onUpdateCartQty(idx, -1)}
                aria-label="Kurangi jumlah"
                className={`${isMobile ? 'w-9 h-9' : 'w-7 h-7'} flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-l transition-colors cursor-pointer`}
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="w-8 text-center font-label text-label-md text-slate-900 tabular-nums">
                {item.qty}
              </span>
              <button
                type="button"
                onClick={() => onUpdateCartQty(idx, 1)}
                disabled={!canIncrease}
                aria-label="Tambah jumlah"
                title={canIncrease ? undefined : 'Stok tidak mencukupi'}
                className={`${isMobile ? 'w-9 h-9' : 'w-7 h-7'} flex items-center justify-center rounded-r transition-colors ${
                  canIncrease
                    ? 'text-slate-600 hover:bg-slate-100 cursor-pointer'
                    : 'text-slate-300 cursor-not-allowed'
                }`}
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      );
    });
  };

  return (
    <div className="flex-1 flex flex-col lg:grid lg:grid-cols-[58fr_42fr] xl:grid-cols-[64fr_36fr] items-stretch">
      {/* Left Panel (Catalog & Scanner) */}
      <section
        aria-label="Pencarian dan Katalog Barang"
        className="flex flex-col gap-gutter-md p-3 sm:p-gutter-lg pb-28 lg:pb-gutter-lg bg-slate-50 min-w-0"
      >
        {/* Store Visual Welcome Strip */}
        <div className="rounded-md border border-emerald-200 bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 text-white overflow-hidden flex items-center justify-between gap-3 p-3 sm:px-4 sm:py-2.5">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-headline text-title-md sm:text-headline-md leading-tight truncate">
              Kasir Cepat · {storeName}
            </span>
            <span className="font-body text-body-sm text-emerald-50 truncate">
              {primaryUnits.length} SKU aktif siap jual · Scan USB/Kamera laptop &amp; HP
            </span>
          </div>
          <div className="w-24 sm:w-32 h-12 sm:h-14 rounded overflow-hidden border border-white/30 shrink-0 bg-emerald-800">
            <img
              src={STORE_HERO_BANNER}
              alt="Ilustrasi Toko Kelontong Berkah"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Barcode / Search Bar + Camera Trigger */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <label className="relative flex items-center flex-1 min-w-0 bg-white border border-slate-200 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20 rounded-md px-3 sm:px-4 py-2.5 transition-colors duration-100">
              <span className="sr-only">Scan barcode atau ketik nama barang</span>
              <ScanBarcode
                className="w-5 h-5 text-emerald-600 mr-2.5 shrink-0"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Scan barcode atau ketik nama barang... [F2]"
                className="w-full min-w-0 border-0 bg-transparent p-0 font-body text-body-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0"
              />
              <span className="hidden sm:inline-flex ml-2 items-center px-2 py-0.5 rounded-sm bg-slate-100 text-slate-600 border border-slate-200 font-mono text-mono-sm shrink-0">
                F2
              </span>
            </label>

            <button
              type="button"
              onClick={() => setIsCameraOpen(true)}
              aria-label="Scan barcode dengan kamera"
              title="Scan barcode via kamera laptop atau HP"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 sm:px-4 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-label text-label-md shrink-0 cursor-pointer transition-colors"
            >
              <Camera className="w-5 h-5" aria-hidden="true" />
              <span className="hidden sm:inline">Kamera</span>
            </button>
          </div>

          {scanFeedback && (
            <div className="px-3 py-1.5 rounded bg-amber-100 text-amber-900 border border-amber-200 font-label text-label-sm">
              {scanFeedback}
            </div>
          )}

          {/* Colorful Category Filter Pills with Category Thumbnails */}
          <div
            className="flex items-center lg:flex-wrap gap-1.5 sm:gap-2 overflow-x-auto pb-1 lg:pb-0"
            role="group"
            aria-label="Filter kategori barang"
          >
            <button
              type="button"
              onClick={() => setActiveCategory('Semua')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-md transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm whitespace-nowrap shrink-0 cursor-pointer ${
                activeCategory === 'Semua'
                  ? 'bg-slate-900 text-white border border-slate-900 shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-400'
              }`}
            >
              <span>Semua</span>
            </button>
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat;
              const style = CATEGORY_STYLES[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`group inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full font-label text-label-md transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? style.pillActive : style.pillIdle
                  }`}
                >
                  <span className="w-6 h-6 rounded-full overflow-hidden border border-white/60 shrink-0 bg-white">
                    <img
                      src={style.image}
                      alt={cat}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-110"
                    />
                  </span>
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Product List (Mobile) / Grid (Desktop) */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-md p-6 text-center flex flex-col items-center gap-3">
            <img
              src={STORE_HERO_BANNER}
              alt="Barang tidak ditemukan"
              referrerPolicy="no-referrer"
              className="w-40 h-24 object-cover rounded border border-slate-200 opacity-85"
            />
            <div>
              <p className="font-title text-title-md text-slate-900 mb-1">
                Barang tidak ditemukan
              </p>
              <p className="font-body text-body-sm text-slate-600">
                Coba kata kunci lain atau pilih kategori Semua.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Grid with Category Illustrations & Tactile Hover Interactions */}
            <div className="hidden lg:grid grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3 items-stretch">
              {filteredProducts.map((p) => {
                const canAdd = canAddUnit(p);
                const isOutOfStock = p.stock_in_base_unit <= 0;
                const isLowStock = p.stock_in_base_unit > 0 && p.stock_in_base_unit <= 20;
                const catStyle = CATEGORY_STYLES[p.category];
                return (
                  <button
                    key={p.unit_id}
                    type="button"
                    disabled={!canAdd}
                    onClick={() => {
                      if (canAdd) onAddToCart(p.product_id, p.unit_id);
                    }}
                    title={canAdd ? undefined : 'Stok tidak mencukupi'}
                    className={`group text-left flex flex-col justify-between bg-white border border-slate-200 rounded-md overflow-hidden transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 h-full ${
                      canAdd
                        ? `${catStyle.cardHover} cursor-pointer hover:-translate-y-1 hover:shadow-md active:translate-y-0 active:scale-[0.99]`
                        : 'opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className={`h-1.5 w-full ${catStyle.accentBar} transition-all duration-200 group-hover:h-2`} />
                    <div className="p-3 flex flex-col justify-between flex-1 w-full gap-2.5">
                      <div className="flex items-center justify-between gap-1.5 w-full">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-sm font-label text-label-sm whitespace-nowrap ${catStyle.softBg} ${catStyle.textColor}`}
                        >
                          {p.category} · {p.unit_name}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm tabular-nums whitespace-nowrap ${
                            isOutOfStock
                              ? 'bg-red-100 text-red-800'
                              : isLowStock
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {isOutOfStock
                            ? 'Habis'
                            : canAdd
                              ? `${p.stock_in_base_unit} ${p.base_unit}`
                              : `Sisa ${remainingForUnit(p)} ${p.base_unit}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 w-full">
                        <div
                          className={`w-14 h-14 rounded-lg overflow-hidden border shrink-0 shadow-2xs ${catStyle.borderColor} ${catStyle.softBg}`}
                        >
                          <img
                            src={catStyle.image}
                            alt={p.category}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-title text-title-md text-slate-900 leading-snug mb-0.5 line-clamp-2 group-hover:text-emerald-800 transition-colors">
                            {p.product_name}
                          </h3>
                          <p className="font-mono text-mono-sm text-slate-500 tabular-nums truncate">
                            {p.barcode}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 w-full">
                        <span className="font-headline text-headline-md text-emerald-700 tabular-nums">
                          {formatRp(p.price)}
                        </span>
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200 ${catStyle.softBg} ${catStyle.textColor} ${catStyle.plusHover} group-hover:scale-110`}
                        >
                          <PlusCircle className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Mobile List with Category Illustrations & Tactile Hover/Active Interactions */}
            <div className="flex flex-col gap-2 lg:hidden">
              {filteredProducts.map((p) => {
                const canAdd = canAddUnit(p);
                const isOutOfStock = p.stock_in_base_unit <= 0;
                const catStyle = CATEGORY_STYLES[p.category];
                return (
                  <button
                    key={p.unit_id}
                    type="button"
                    disabled={!canAdd}
                    onClick={() => {
                      if (canAdd) onAddToCart(p.product_id, p.unit_id);
                    }}
                    title={canAdd ? undefined : 'Stok tidak mencukupi'}
                    className={`group w-full text-left flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-md p-3 transition-all duration-150 ${
                      canAdd
                        ? `${catStyle.cardHover} cursor-pointer hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.99]`
                        : 'opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`w-12 h-12 rounded-lg overflow-hidden border shrink-0 ${catStyle.borderColor} ${catStyle.softBg}`}
                      >
                        <img
                          src={catStyle.image}
                          alt={p.category}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-110"
                        />
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm whitespace-nowrap ${catStyle.softBg} ${catStyle.textColor}`}
                          >
                            {p.category} · {p.unit_name}
                          </span>
                          <span
                            className={`font-label text-label-sm tabular-nums whitespace-nowrap ${
                              isOutOfStock
                                ? 'text-red-600'
                                : canAdd
                                  ? 'text-slate-500'
                                  : 'text-amber-700'
                            }`}
                          >
                            {isOutOfStock
                              ? 'Stok habis'
                              : canAdd
                                ? `Stok: ${p.stock_in_base_unit} ${p.base_unit}`
                                : `Sisa: ${remainingForUnit(p)} ${p.base_unit}`}
                          </span>
                        </div>
                        <h3 className="font-title text-title-md text-slate-900 truncate group-hover:text-emerald-800 transition-colors">
                          {p.product_name}
                        </h3>
                        <span className="font-headline text-title-md text-emerald-700 tabular-nums">
                          {formatRp(p.price)}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${catStyle.softBg} ${catStyle.textColor} ${catStyle.plusHover} group-hover:scale-110`}
                    >
                      <Plus className="w-5 h-5 transition-transform duration-200 group-hover:rotate-90" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Right Panel (Desktop Cart & Checkout) */}
      <aside
        aria-label="Keranjang Belanja dan Pembayaran"
        className="hidden lg:flex flex-col justify-between bg-white border-l border-slate-200 min-w-0 sticky top-[57px] h-[calc(100vh-57px)]"
      >
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap shrink-0 relative bg-slate-50/60">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-headline text-headline-md text-slate-900 whitespace-nowrap">
              Keranjang
            </h2>
            <span
              role="status"
              className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-label text-label-md tabular-nums shrink-0"
            >
              {totalItems}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {heldCarts.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowHeldMenu((prev) => !prev)}
                  className="inline-flex items-center justify-center gap-1 bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-1 rounded font-label text-label-sm cursor-pointer whitespace-nowrap"
                >
                  <span>Ditahan ({heldCarts.length})</span>
                </button>
                {showHeldMenu && (
                  <div className="absolute right-0 mt-1 w-64 bg-white border border-slate-200 rounded-md shadow-lg z-40 p-2 flex flex-col gap-1">
                    <p className="font-label text-label-sm text-slate-500 px-1 pb-1 border-b border-slate-100">
                      Pilih keranjang untuk dilanjutkan:
                    </p>
                    {heldCarts.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => {
                          onResumeHeldCart(h.id);
                          setShowHeldMenu(false);
                        }}
                        className="w-full text-left px-2 py-1.5 rounded hover:bg-slate-100 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-label text-label-md text-slate-900 truncate">
                          {h.label}
                        </span>
                        <span className="font-body text-body-sm text-slate-500 tabular-nums shrink-0">
                          {h.items.reduce((s, i) => s + i.qty, 0)} item
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onHoldCart}
              className="inline-flex items-center justify-center gap-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <PauseCircle className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>Tahan</span>
            </button>
            <button
              type="button"
              onClick={handleResetClick}
              aria-label="Reset keranjang"
              title="Reset keranjang"
              className="inline-flex items-center justify-center w-8 h-8 rounded bg-white hover:bg-red-50 hover:text-red-600 text-slate-600 border border-slate-200 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 px-4">
          {renderCartItems(false)}
        </div>

        <div className="border-t border-slate-200 bg-slate-50 p-4 shrink-0">
          {renderPaymentPanel(false)}
        </div>
      </aside>

      {/* Mobile Sticky Bottom Cart Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-3 py-2.5 flex items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5 text-label-sm">
            <span className="font-label text-slate-600 tabular-nums">{totalItems} Item</span>
            <span className="text-slate-300">·</span>
            <span className="font-label text-emerald-700">
              {isEffectivelyOnline && paymentMethod === 'qris' ? 'QRIS' : 'Tunai'}
            </span>
          </div>
          <span className="font-headline text-headline-md text-slate-900 tabular-nums truncate">
            {formatRp(total)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsMobileSheetOpen(true)}
          className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded font-label text-label-md whitespace-nowrap cursor-pointer min-h-[44px] shrink-0"
        >
          <ShoppingCart className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Lihat Keranjang</span>
        </button>
      </div>

      {/* Mobile Bottom-Sheet Cart & Checkout Drawer */}
      {isMobileSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mob-sheet-title"
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/50"
        >
          <div className="bg-white rounded-t-xl border-t border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 id="mob-sheet-title" className="font-headline text-headline-md text-slate-900 truncate">
                  Keranjang Belanja
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-label text-label-sm tabular-nums shrink-0">
                  {totalItems}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onHoldCart();
                    setIsMobileSheetOpen(false);
                  }}
                  title="Tahan keranjang"
                  aria-label="Tahan keranjang"
                  className="w-9 h-9 rounded border border-slate-200 flex items-center justify-center text-amber-600 cursor-pointer"
                >
                  <PauseCircle className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleResetClick}
                  title="Reset keranjang"
                  aria-label="Reset keranjang"
                  className="w-9 h-9 rounded border border-slate-200 flex items-center justify-center text-slate-600 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileSheetOpen(false)}
                  aria-label="Tutup keranjang"
                  className="w-9 h-9 rounded border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 px-4">
              {renderCartItems(true)}
            </div>

            <div className="p-3.5 border-t border-slate-200 bg-slate-50 shrink-0">
              {renderPaymentPanel(true)}
            </div>
          </div>
        </div>
      )}

      {/* Camera Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isCameraOpen}
        title="Scan Barcode Kasir"
        onDetected={(code) => {
          processScannedBarcode(code);
        }}
        onClose={() => setIsCameraOpen(false)}
      />
    </div>
  );
}
