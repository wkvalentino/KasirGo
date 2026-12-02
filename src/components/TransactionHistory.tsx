import { useLiveQuery } from 'dexie-react-hooks';
import {
  Clock,
  Download,
  FileJson,
  FileSpreadsheet,
  Package,
  Play,
  Printer,
  ReceiptText,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, formatDateTimeID, formatRp, formatTimeID, localDb } from '../db/localDb';
import {
  CashierRecord,
  CatalogUnitRecord,
  Category,
  HeldCartRecord,
  PaymentMethod,
  ProductRecord,
  TransactionRecord,
} from '../types/pos';

interface TransactionHistoryProps {
  isSyncing: boolean;
  canManageData: boolean;
  onNotify: (message: string, type?: 'success' | 'warning') => void;
  onInspectReceipt: (trx: TransactionRecord) => void;
  onResumeHeldCart: (heldId: string) => void;
  onDeleteHeldCart: (heldId: string) => void;
  onSyncNow: () => void;
}

type SubTab = 'transaksi' | 'ditahan' | 'antrean';
type DateFilter = 'semua' | 'hari-ini' | '7-hari' | '30-hari';

function isWithinDateFilter(iso: string, filter: DateFilter): boolean {
  if (filter === 'semua') return true;
  const date = new Date(iso);
  const now = new Date();
  if (filter === 'hari-ini') return date.toDateString() === now.toDateString();
  const days = filter === '7-hari' ? 7 : 30;
  const diffDays = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
  return diffDays >= 0 && diffDays < days;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function syncStateLabel(trx: TransactionRecord): string {
  return trx.last_sync_error ? 'GAGAL' : trx.status;
}

export function TransactionHistory({
  isSyncing,
  canManageData,
  onNotify,
  onInspectReceipt,
  onResumeHeldCart,
  onDeleteHeldCart,
  onSyncNow,
}: TransactionHistoryProps) {
  const transactions = useLiveQuery(
    () => localDb.transactions.orderBy('created_at').reverse().toArray(),
    [],
    [] as TransactionRecord[]
  );
  const heldCarts = useLiveQuery(
    () => localDb.heldCarts.orderBy('created_at').reverse().toArray(),
    [],
    [] as HeldCartRecord[]
  );
  const catalogRows = useLiveQuery(
    () => localDb.catalog.filter((r) => r.is_deleted !== true).toArray(),
    [],
    [] as CatalogUnitRecord[]
  );
  const cashiers = useLiveQuery(
    () => localDb.cashiers.toArray(),
    [],
    [] as CashierRecord[]
  );

  const [subTab, setSubTab] = useState<SubTab>('transaksi');
  const [query, setQuery] = useState<string>('');
  const [methodFilter, setMethodFilter] = useState<'semua' | PaymentMethod>('semua');
  const [dateFilter, setDateFilter] = useState<DateFilter>('semua');
  const [cashierFilter, setCashierFilter] = useState<string>('semua');
  const [categoryFilter, setCategoryFilter] = useState<'semua' | Category>('semua');
  const [showPrintReport, setShowPrintReport] = useState<boolean>(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  const unitById = useMemo(() => {
    const map = new Map<string, CatalogUnitRecord>();
    for (const r of catalogRows) map.set(r.unit_id, r);
    return map;
  }, [catalogRows]);

  const cashierNames = useMemo(() => {
    const names = new Set<string>();
    for (const cashier of cashiers) names.add(cashier.name);
    for (const trx of transactions) names.add(trx.cashier);
    return Array.from(names).filter(Boolean).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [cashiers, transactions]);

  useEffect(() => {
    const handleAfterPrint = () => setShowPrintReport(false);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const totalOmzet = transactions.reduce((sum, t) => sum + t.total, 0);
  const totalTunai = transactions
    .filter((t) => t.payment_method === 'tunai')
    .reduce((sum, t) => sum + t.total, 0);
  const totalQris = transactions
    .filter((t) => t.payment_method === 'qris')
    .reduce((sum, t) => sum + t.total, 0);
  const totalItemsSold = transactions.reduce(
    (sum, t) => sum + t.items.reduce((s, i) => s + i.qty, 0),
    0
  );
  const unsyncedTrx = transactions.filter((t) => t.status === 'UNSYNCED');

  const q = query.trim().toLowerCase();
  const filteredTransactions = transactions.filter((t) => {
    const matchMethod = methodFilter === 'semua' || t.payment_method === methodFilter;
    const matchQuery =
      !q ||
      t.receipt_number.toLowerCase().includes(q) ||
      t.cashier.toLowerCase().includes(q) ||
      t.items.some((i) => i.name.toLowerCase().includes(q));
    const matchDate = isWithinDateFilter(t.created_at, dateFilter);
    const matchCashier = cashierFilter === 'semua' || t.cashier === cashierFilter;
    const matchCategory =
      categoryFilter === 'semua' ||
      t.items.some((i) => unitById.get(i.unit_id)?.category === categoryFilter);
    return matchMethod && matchQuery && matchDate && matchCashier && matchCategory;
  });

  const filteredOmzet = filteredTransactions.reduce((sum, trx) => sum + trx.total, 0);
  const topProducts = useMemo(() => {
    const aggregate = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const trx of filteredTransactions) {
      for (const item of trx.items) {
        const current = aggregate.get(item.name) || {
          name: item.name,
          qty: 0,
          revenue: 0,
        };
        current.qty += item.qty;
        current.revenue += item.line_total;
        aggregate.set(item.name, current);
      }
    }
    return Array.from(aggregate.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [filteredTransactions]);

  const hourlySales = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      total: 0,
      count: 0,
    }));
    for (const trx of filteredTransactions) {
      const hour = new Date(trx.created_at).getHours();
      buckets[hour].total += trx.total;
      buckets[hour].count += 1;
    }
    return buckets
      .filter((bucket) => bucket.count > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [filteredTransactions]);

  const handleExportCsv = () => {
    const headers = [
      'No Struk',
      'Idempotency Key',
      'Waktu',
      'Kasir',
      'Metode',
      'Subtotal',
      'Diskon',
      'Total',
      'Status Sync',
    ];
    const rows = filteredTransactions.map((t) => [
      t.receipt_number,
      t.idempotency_key,
      formatDateTimeID(t.created_at),
      t.cashier,
      t.payment_method.toUpperCase(),
      t.subtotal,
      t.discount,
      t.total,
      t.status,
    ]);
    const csvContent = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-kasirgo-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(`Laporan CSV diekspor (${filteredTransactions.length} transaksi).`);
  };

  const handleExportJson = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      store: 'Toko Kelontong Berkah',
      transactions,
      catalog: catalogRows,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backup-pos-berkah-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    const headers = ['No Struk', 'Waktu', 'Kasir', 'Metode', 'Subtotal', 'Diskon', 'Total', 'Status'];
    const body = filteredTransactions.map((trx) => [
      trx.receipt_number,
      formatDateTimeID(trx.created_at),
      trx.cashier,
      trx.payment_method.toUpperCase(),
      formatRp(trx.subtotal),
      formatRp(trx.discount),
      formatRp(trx.total),
      syncStateLabel(trx),
    ]);
    const tableRows = [headers, ...body]
      .map(
        (row) =>
          `<tr>${row.map((cell) => `<td>${escapeHtml(String(cell))}</td>`).join('')}</tr>`
      )
      .join('');
    const html = `<!doctype html><html><head><meta charset="UTF-8" /></head><body><table border="1">${tableRows}</table></body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-kasirgo-${new Date().toISOString().slice(0, 10)}.xls`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(`Laporan Excel diekspor (${filteredTransactions.length} transaksi).`);
  };

  const handleImportJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!canManageData) {
      onNotify('Hanya admin yang bisa memulihkan backup.', 'warning');
      return;
    }
    if (
      !window.confirm(
        'Timpa seluruh transaksi dan katalog lokal dengan isi file backup ini? Tindakan ini tidak bisa diurungkan.'
      )
    ) {
      return;
    }

    try {
      const parsed = JSON.parse(await file.text()) as {
        transactions?: unknown;
        catalog?: unknown;
      };
      const importedTransactions = Array.isArray(parsed.transactions)
        ? (parsed.transactions as TransactionRecord[])
        : [];
      const importedCatalog = Array.isArray(parsed.catalog)
        ? (parsed.catalog as CatalogUnitRecord[])
        : [];

      if (importedTransactions.length === 0 && importedCatalog.length === 0) {
        throw new Error('File tidak berisi data transaksi atau katalog yang dikenali.');
      }

      const products = new Map<string, ProductRecord>();
      for (const unit of importedCatalog) {
        if (!unit?.product_id) continue;
        products.set(unit.product_id, {
          id: unit.product_id,
          name: unit.product_name || 'Produk',
          category: unit.category || 'Sembako',
          base_unit: unit.base_unit || 'pcs',
          stock_in_base_unit: Number(unit.stock_in_base_unit) || 0,
          updated_at: unit.updated_at || new Date().toISOString(),
          is_demo: unit.is_demo,
          is_dirty: true,
        });
      }

      await localDb.transaction(
        'rw',
        [localDb.transactions, localDb.catalog, localDb.products],
        async () => {
          await localDb.transactions.clear();
          await localDb.catalog.clear();
          await localDb.products.clear();
          if (importedTransactions.length > 0) {
            await localDb.transactions.bulkPut(importedTransactions);
          }
          if (importedCatalog.length > 0) await localDb.catalog.bulkPut(importedCatalog);
          if (products.size > 0) await localDb.products.bulkPut(Array.from(products.values()));
        }
      );

      onNotify(
        `Backup dipulihkan: ${importedTransactions.length} transaksi, ${importedCatalog.length} satuan barang.`
      );
    } catch (error) {
      onNotify(
        error instanceof Error ? `Gagal memulihkan backup: ${error.message}` : 'File backup rusak.',
        'warning'
      );
    }
  };

  const handlePrintReport = () => {
    setShowPrintReport(true);
    window.setTimeout(() => window.print(), 50);
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md sm:gap-gutter-lg">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className="font-headline text-headline-md sm:text-headline-lg text-slate-900">
            Riwayat Transaksi &amp; Cadangan Data
          </h1>
          <p className="font-body text-body-sm sm:text-body-md text-slate-600">
            Pantau status sinkronisasi transaksi lokal (SYNCED / UNSYNCED), antrean offline, dan unduh backup CSV/JSON.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncNow}
            className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded font-label text-label-md transition-colors duration-100 whitespace-nowrap cursor-pointer disabled:opacity-60 min-h-[40px]"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isSyncing ? 'Menyinkronkan...' : 'Sync Sekarang'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 px-3 py-2 rounded font-label text-label-md transition-colors duration-100 whitespace-nowrap cursor-pointer min-h-[40px]"
          >
            <Download className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 px-3 py-2 rounded font-label text-label-md transition-colors duration-100 whitespace-nowrap cursor-pointer min-h-[40px]"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 px-3 py-2 rounded font-label text-label-md transition-colors duration-100 whitespace-nowrap cursor-pointer min-h-[40px]"
          >
            <Printer className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <span>Cetak Laporan</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 px-3 py-2 rounded font-label text-label-md transition-colors duration-100 whitespace-nowrap cursor-pointer min-h-[40px]"
          >
            <FileJson className="w-4 h-4 text-sky-600" aria-hidden="true" />
            <span>Backup JSON</span>
          </button>

          {canManageData && (
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 px-3 py-2 rounded font-label text-label-md transition-colors duration-100 whitespace-nowrap cursor-pointer min-h-[40px]"
            >
              <Upload className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>Pulihkan</span>
            </button>
          )}
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => void handleImportJson(event)}
          />
        </div>
      </div>

      {/* Colorful Summary Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-emerald-200 rounded-md p-4 flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-slate-600">Total Omzet</span>
            <span className="font-headline text-headline-md sm:text-headline-lg text-slate-900 tabular-nums truncate">
              {formatRp(totalOmzet)}
            </span>
            <span className="font-body text-body-sm text-slate-500 tabular-nums">
              Tunai {formatRp(totalTunai)} · QRIS {formatRp(totalQris)}
            </span>
          </div>
          <div className="w-9 h-9 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white border border-sky-200 rounded-md p-4 flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-slate-600">Total Transaksi</span>
            <span className="font-headline text-headline-md sm:text-headline-lg text-slate-900 tabular-nums">
              {transactions.length} Struk
            </span>
            <span className="font-body text-body-sm text-slate-500">
              Tersimpan di IndexedDB
            </span>
          </div>
          <div className="w-9 h-9 rounded-md bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white border border-indigo-200 rounded-md p-4 flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-slate-600">Unit Terjual</span>
            <span className="font-headline text-headline-md sm:text-headline-lg text-slate-900 tabular-nums">
              {totalItemsSold} Item
            </span>
            <span className="font-body text-body-sm text-slate-500">
              Lintas seluruh satuan
            </span>
          </div>
          <div className="w-9 h-9 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white border border-amber-200 rounded-md p-4 flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-slate-600">Antrean &amp; Ditahan</span>
            <span className="font-headline text-headline-md sm:text-headline-lg text-slate-900 tabular-nums">
              {unsyncedTrx.length + heldCarts.length}
            </span>
            <span className="font-body text-body-sm text-slate-500 tabular-nums">
              {unsyncedTrx.length} UNSYNCED · {heldCarts.length} ditahan
            </span>
          </div>
          <div className="w-9 h-9 rounded-md bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Sub-Tabs (Scrollable on narrow mobile) */}
      <div className="flex items-center overflow-x-auto pb-1">
        <div
          role="tablist"
          aria-label="Bagian Riwayat & Laporan"
          className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded border border-slate-200"
        >
          <button
            role="tab"
            type="button"
            aria-selected={subTab === 'transaksi'}
            onClick={() => setSubTab('transaksi')}
            className={`px-3 py-1.5 rounded-sm font-label text-label-md whitespace-nowrap cursor-pointer ${
              subTab === 'transaksi'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Riwayat Transaksi ({transactions.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={subTab === 'ditahan'}
            onClick={() => setSubTab('ditahan')}
            className={`px-3 py-1.5 rounded-sm font-label text-label-md whitespace-nowrap cursor-pointer ${
              subTab === 'ditahan'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Keranjang Ditahan ({heldCarts.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={subTab === 'antrean'}
            onClick={() => setSubTab('antrean')}
            className={`px-3 py-1.5 rounded-sm font-label text-label-md whitespace-nowrap cursor-pointer ${
              subTab === 'antrean'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Antrean UNSYNCED ({unsyncedTrx.length})
          </button>
        </div>
      </div>

      {subTab === 'transaksi' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-md p-3">
            <label className="relative flex items-center flex-1 min-w-0 bg-white border border-slate-200 focus-within:border-emerald-600 rounded-md px-3 py-2">
              <span className="sr-only">Cari nomor struk atau nama barang</span>
              <Search className="w-5 h-5 text-emerald-600 mr-2 shrink-0" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nomor struk atau nama barang..."
                className="w-full min-w-0 border-0 bg-transparent p-0 font-body text-body-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0"
              />
            </label>

            <div className="flex items-center gap-1.5 overflow-x-auto" role="group" aria-label="Filter pembayaran">
              {(['semua', 'tunai', 'qris'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethodFilter(m)}
                  className={`px-3 py-1.5 rounded-full font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer ${
                    methodFilter === m
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {m === 'semua' ? 'Semua Metode' : m === 'tunai' ? 'Tunai' : 'QRIS'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-slate-500">Periode</span>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as DateFilter)}
                className="rounded border border-slate-200 bg-white px-2.5 py-2 font-label text-label-md text-slate-800 focus:border-emerald-600 focus:outline-none cursor-pointer"
              >
                <option value="semua">Semua waktu</option>
                <option value="hari-ini">Hari ini</option>
                <option value="7-hari">7 hari terakhir</option>
                <option value="30-hari">30 hari terakhir</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-slate-500">Kasir</span>
              <select
                value={cashierFilter}
                onChange={(e) => setCashierFilter(e.target.value)}
                className="rounded border border-slate-200 bg-white px-2.5 py-2 font-label text-label-md text-slate-800 focus:border-emerald-600 focus:outline-none cursor-pointer"
              >
                <option value="semua">Semua kasir</option>
                {cashierNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-slate-500">Kategori</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'semua' | Category)}
                className="rounded border border-slate-200 bg-white px-2.5 py-2 font-label text-label-md text-slate-800 focus:border-emerald-600 focus:outline-none cursor-pointer"
              >
                <option value="semua">Semua kategori</option>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            <div className="bg-emerald-50 border border-emerald-200 rounded-md p-3 flex flex-col gap-1">
              <span className="font-label text-label-md text-emerald-800">Omzet Sesuai Filter</span>
              <span className="font-headline text-headline-md text-emerald-900 tabular-nums truncate">
                {formatRp(filteredOmzet)}
              </span>
              <span className="font-body text-body-sm text-emerald-700 tabular-nums">
                {filteredTransactions.length} transaksi · {topProducts.length} produk terlaris
              </span>
            </div>

            <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-col gap-2">
              <span className="font-label text-label-md text-slate-600">Produk Terlaris</span>
              {topProducts.length === 0 ? (
                <span className="font-body text-body-sm text-slate-500">Belum ada data.</span>
              ) : (
                <ol className="flex flex-col gap-1">
                  {topProducts.map((product, index) => (
                    <li
                      key={`${product.name}-${index}`}
                      className="flex items-center justify-between gap-2 font-body text-body-sm text-slate-700"
                    >
                      <span className="truncate">
                        {index + 1}. {product.name}
                      </span>
                      <span className="font-label text-label-sm text-emerald-700 tabular-nums shrink-0">
                        {formatRp(product.revenue)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-col gap-2">
              <span className="font-label text-label-md text-slate-600">Jam Penjualan Tertinggi</span>
              {hourlySales.length === 0 ? (
                <span className="font-body text-body-sm text-slate-500">Belum ada data.</span>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {hourlySales.map((hour) => (
                    <span
                      key={hour.hour}
                      className="px-2 py-1 rounded bg-indigo-50 border border-indigo-200 font-label text-label-sm text-indigo-700 tabular-nums"
                      title={`${hour.count} transaksi`}
                    >
                      {String(hour.hour).padStart(2, '0')}:00 · {formatRp(hour.total)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Transaction Cards (< md) */}
          <div className="flex flex-col gap-2.5 md:hidden">
            {filteredTransactions.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-md p-8 text-center">
                <p className="font-title text-title-md text-slate-900 mb-1">
                  Belum ada transaksi yang sesuai
                </p>
                <p className="font-body text-body-sm text-slate-600">
                  Transaksi dari Kasir akan tercatat otomatis secara offline-first di sini.
                </p>
              </div>
            ) : (
              filteredTransactions.map((t) => (
                <div
                  key={t.id}
                  className="bg-white border border-slate-200 rounded-md p-3 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-body-sm font-semibold text-slate-900 tabular-nums truncate">
                        {t.receipt_number}
                      </p>
                      <p className="font-body text-body-sm text-slate-500 tabular-nums">
                        {formatDateTimeID(t.created_at)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                        t.last_sync_error
                          ? 'bg-red-100 text-red-800'
                          : t.status === 'SYNCED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                      title={t.last_sync_error || undefined}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          t.last_sync_error
                            ? 'bg-red-600'
                            : t.status === 'SYNCED'
                              ? 'bg-emerald-600'
                              : 'bg-amber-600'
                        }`}
                        aria-hidden="true"
                      />
                      {syncStateLabel(t)}
                    </span>
                  </div>

                  <p className="font-body text-body-sm text-slate-700">
                    {t.items.map((i) => `${i.qty}× ${i.name} (${i.unit_name})`).join(', ')}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="font-headline text-title-md text-emerald-700 tabular-nums">
                        {formatRp(t.total)}
                      </span>
                      <span className="font-label text-label-sm text-slate-500">
                        · {t.payment_method === 'tunai' ? 'Tunai' : 'QRIS'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectReceipt(t)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-200 bg-slate-50 hover:border-emerald-600 font-label text-label-sm text-slate-900 cursor-pointer"
                    >
                      <ReceiptText className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      <span>Struk</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table (md+) */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="px-4 py-3 font-label text-label-md text-slate-600 whitespace-nowrap">
                      No. Struk &amp; Waktu
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-slate-600 whitespace-nowrap">
                      Ringkasan Belanja
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-slate-600 whitespace-nowrap">
                      Metode
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-slate-600 whitespace-nowrap">
                      Status Sync
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-slate-600 text-right whitespace-nowrap">
                      Total
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-slate-600 text-right whitespace-nowrap">
                      Struk
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center">
                        <p className="font-title text-title-md text-slate-900 mb-1">
                          Belum ada transaksi yang sesuai
                        </p>
                        <p className="font-body text-body-sm text-slate-600">
                          Transaksi dari Kasir akan tercatat otomatis secara offline-first di sini.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50 transition-colors duration-100">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-mono text-body-sm font-semibold text-slate-900 tabular-nums">
                              {t.receipt_number}
                            </span>
                            <span className="font-body text-body-sm text-slate-500 tabular-nums">
                              {formatDateTimeID(t.created_at)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-body text-body-md text-slate-900">
                            {t.items.map((i) => `${i.qty}× ${i.name} (${i.unit_name})`).join(', ')}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`font-label text-label-sm ${
                              t.payment_method === 'qris' ? 'text-sky-700' : 'text-emerald-700'
                            }`}
                          >
                            {t.payment_method === 'tunai' ? 'Tunai' : 'QRIS'}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap align-top">
                          <div className="flex flex-col items-start gap-0.5">
                            <span
                              className={`inline-flex items-center gap-1.5 font-label text-label-sm ${
                                t.last_sync_error
                                  ? 'text-red-700'
                                  : t.status === 'SYNCED'
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                              }`}
                              title={t.last_sync_error || undefined}
                            >
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  t.last_sync_error
                                    ? 'bg-red-600'
                                    : t.status === 'SYNCED'
                                      ? 'bg-emerald-600'
                                      : 'bg-amber-600'
                                }`}
                                aria-hidden="true"
                              />
                              <span>{syncStateLabel(t)}</span>
                            </span>
                            {t.last_sync_error && (
                              <span className="font-body text-[11px] text-red-600 max-w-[260px] whitespace-normal break-words">
                                {t.last_sync_error}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <span className="font-headline text-title-md text-slate-900 tabular-nums">
                            {formatRp(t.total)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onInspectReceipt(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:border-emerald-600 font-label text-label-sm text-slate-900 cursor-pointer"
                          >
                            <ReceiptText className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                            <span>Struk</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {subTab === 'ditahan' && (
        <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-200">
          {heldCarts.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-title text-title-md text-slate-900 mb-1">
                Tidak ada keranjang ditahan
              </p>
              <p className="font-body text-body-sm text-slate-600">
                Gunakan tombol Tahan di layar Kasir untuk menyimpan sementara belanjaan pelanggan.
              </p>
            </div>
          ) : (
            heldCarts.map((held) => {
              const itemCount = held.items.reduce((s, i) => s + i.qty, 0);
              const total = held.items.reduce((sum, item) => {
                const u = unitById.get(item.unit_id);
                return sum + (u ? u.price * item.qty : 0);
              }, 0);
              return (
                <div
                  key={held.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-title text-title-md text-slate-900">
                        {held.label}
                      </span>
                      <span className="font-body text-body-sm text-slate-500 tabular-nums">
                        · {formatTimeID(held.created_at)} · {itemCount} item
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-slate-600">
                      {held.items
                        .map((i) => {
                          const u = unitById.get(i.unit_id);
                          return u ? `${i.qty}× ${u.product_name} (${u.unit_name})` : '';
                        })
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-headline text-title-md text-emerald-700 tabular-nums mr-2">
                      {formatRp(Math.max(0, total - held.discount))}
                    </span>
                    <button
                      type="button"
                      onClick={() => onResumeHeldCart(held.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-label text-label-md cursor-pointer"
                    >
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>Lanjutkan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHeldCart(held.id)}
                      aria-label={`Hapus ${held.label}`}
                      className="w-9 h-9 rounded border border-slate-200 flex items-center justify-center text-slate-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {subTab === 'antrean' && (
        <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-200">
          {unsyncedTrx.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-title text-title-md text-slate-900 mb-1">
                Semua transaksi sudah SYNCED
              </p>
              <p className="font-body text-body-sm text-slate-600">
                Transaksi yang dibuat saat perangkat offline akan mengantre di sini dengan status UNSYNCED dan idempotency key unik.
              </p>
            </div>
          ) : (
            unsyncedTrx.map((t) => (
              <div
                key={t.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-mono text-body-sm font-semibold text-slate-900 tabular-nums truncate">
                    {t.receipt_number} · Key {t.idempotency_key.slice(0, 8)}
                  </span>
                  <span className="font-body text-body-sm text-slate-500">
                    {formatDateTimeID(t.created_at)} · {t.items.length} baris barang
                    {t.sync_attempts ? ` · ${t.sync_attempts} percobaan sync` : ''}
                  </span>
                  {t.last_sync_error && (
                    <span className="font-body text-body-sm text-red-600 truncate" title={t.last_sync_error}>
                      Gagal: {t.last_sync_error}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-label text-label-sm ${
                      t.last_sync_error ? 'text-red-700' : 'text-amber-700'
                    }`}
                  >
                    {syncStateLabel(t)}
                  </span>
                  <span className="font-headline text-title-md text-slate-900 tabular-nums">
                    {formatRp(t.total)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {showPrintReport && (
        <section id="cashiergo-report-print" className="hidden">
          <h1>Laporan Penjualan KasirGo</h1>
          <p>Dicetak: {formatDateTimeID(new Date().toISOString())}</p>
          <p>
            Filter: {dateFilter} · {cashierFilter} · {categoryFilter} · {methodFilter}
          </p>
          <p>
            <strong>Total omzet sesuai filter: {formatRp(filteredOmzet)}</strong>
          </p>

          <h2>Produk Terlaris</h2>
          <table>
            <thead>
              <tr>
                <th>Produk</th>
                <th>Qty</th>
                <th>Omzet</th>
              </tr>
            </thead>
            <tbody>
              {topProducts.map((product) => (
                <tr key={product.name}>
                  <td>{product.name}</td>
                  <td>{product.qty}</td>
                  <td>{formatRp(product.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2>Transaksi</h2>
          <table>
            <thead>
              <tr>
                <th>No Struk</th>
                <th>Waktu</th>
                <th>Kasir</th>
                <th>Metode</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.map((trx) => (
                <tr key={trx.id}>
                  <td>{trx.receipt_number}</td>
                  <td>{formatDateTimeID(trx.created_at)}</td>
                  <td>{trx.cashier}</td>
                  <td>{trx.payment_method.toUpperCase()}</td>
                  <td>{formatRp(trx.total)}</td>
                  <td>{syncStateLabel(trx)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
