import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Clock,
  Package,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useMemo } from 'react';
import { formatRp, localDb } from '../db/localDb';
import { NavTab, ProductRecord, TransactionRecord } from '../types/pos';

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  unsyncedCount: number;
  heldCount: number;
  storeName: string;
  cashierName: string;
  canManageMaster: boolean;
}

const LOW_STOCK_LIMIT = 20;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function DashboardView({
  onNavigate,
  unsyncedCount,
  heldCount,
  storeName,
  cashierName,
  canManageMaster,
}: DashboardViewProps) {
  const transactions = useLiveQuery(
    () => localDb.transactions.orderBy('created_at').reverse().toArray(),
    [],
    [] as TransactionRecord[]
  );
  const products = useLiveQuery(
    () => localDb.products.filter((p) => p.is_deleted !== true).toArray(),
    [],
    [] as ProductRecord[]
  );

  const stats = useMemo(() => {
    const today = dayKey(new Date());
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = dayKey(yesterdayDate);

    let todayTotal = 0;
    let yesterdayTotal = 0;
    let todayCount = 0;
    let todayItems = 0;

    for (const trx of transactions) {
      const key = dayKey(new Date(trx.created_at));
      if (key === today) {
        todayTotal += trx.total;
        todayCount += 1;
        todayItems += trx.items.reduce((sum, item) => sum + item.qty, 0);
      } else if (key === yesterday) {
        yesterdayTotal += trx.total;
      }
    }

    const trend =
      yesterdayTotal > 0 ? Math.round(((todayTotal - yesterdayTotal) / yesterdayTotal) * 100) : null;

    return { todayTotal, yesterdayTotal, todayCount, todayItems, trend };
  }, [transactions]);

  const weekly = useMemo(() => {
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(base);
      date.setDate(base.getDate() - (6 - index));
      const key = dayKey(date);
      const dayTransactions = transactions.filter(
        (trx) => dayKey(new Date(trx.created_at)) === key
      );
      return {
        label: date.toLocaleDateString('id-ID', { weekday: 'short' }),
        total: dayTransactions.reduce((sum, trx) => sum + trx.total, 0),
        count: dayTransactions.length,
        isToday: index === 6,
      };
    });
  }, [transactions]);

  const maxDaily = Math.max(...weekly.map((d) => d.total), 1);
  const lowStock = products
    .filter((p) => p.stock_in_base_unit <= LOW_STOCK_LIMIT)
    .sort((a, b) => a.stock_in_base_unit - b.stock_in_base_unit);
  const outOfStockCount = lowStock.filter((p) => p.stock_in_base_unit <= 0).length;
  const attentionCount = lowStock.length + unsyncedCount + heldCount;

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md sm:gap-gutter-lg">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-label-md text-emerald-700">
            {greeting()}, {cashierName}
          </span>
          <h1 className="font-headline text-headline-md sm:text-headline-lg text-slate-900">
            Ringkasan {storeName}
          </h1>
          <p className="font-body text-body-sm sm:text-body-md text-slate-600">
            Pantau penjualan hari ini dan hal yang perlu segera ditangani.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('kasir')}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded font-label text-label-md transition-colors cursor-pointer min-h-[44px]"
        >
          <ShoppingBag className="w-4 h-4" aria-hidden="true" />
          <span>Buka Kasir</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-white border border-emerald-200 rounded-md p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-slate-600">Omzet Hari Ini</span>
            <span className="w-9 h-9 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" aria-hidden="true" />
            </span>
          </div>
          <span className="font-headline text-headline-md text-slate-900 tabular-nums truncate">
            {formatRp(stats.todayTotal)}
          </span>
          <span
            className={`font-body text-body-sm tabular-nums ${
              stats.trend === null
                ? 'text-slate-500'
                : stats.trend >= 0
                  ? 'text-emerald-700'
                  : 'text-red-600'
            }`}
          >
            {stats.trend === null
              ? 'Belum ada data kemarin'
              : `${stats.trend >= 0 ? '+' : ''}${stats.trend}% vs kemarin · ${formatRp(stats.yesterdayTotal)}`}
          </span>
        </div>

        <div className="bg-white border border-sky-200 rounded-md p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-slate-600">Transaksi Hari Ini</span>
            <span className="w-9 h-9 rounded-md bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
            </span>
          </div>
          <span className="font-headline text-headline-md text-slate-900 tabular-nums">
            {stats.todayCount} Struk
          </span>
          <span className="font-body text-body-sm text-slate-500 tabular-nums">
            {stats.todayItems} unit terjual
          </span>
        </div>

        <div className="bg-white border border-indigo-200 rounded-md p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-slate-600">Stok Perlu Perhatian</span>
            <span className="w-9 h-9 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" aria-hidden="true" />
            </span>
          </div>
          <span className="font-headline text-headline-md text-slate-900 tabular-nums">
            {lowStock.length} Produk
          </span>
          <span className="font-body text-body-sm text-red-600 tabular-nums">
            {outOfStockCount} habis · {lowStock.length - outOfStockCount} menipis
          </span>
        </div>

        <div className="bg-white border border-amber-200 rounded-md p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-slate-600">Antrean & Ditahan</span>
            <span className="w-9 h-9 rounded-md bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </span>
          </div>
          <span className="font-headline text-headline-md text-slate-900 tabular-nums">
            {unsyncedCount + heldCount}
          </span>
          <span className="font-body text-body-sm text-slate-500 tabular-nums">
            {unsyncedCount} UNSYNCED · {heldCount} ditahan
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[62fr_38fr] gap-3 sm:gap-gutter-lg">
        <section className="bg-white border border-slate-200 rounded-md p-4 sm:p-gutter-lg flex flex-col gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-title-md text-slate-900">Penjualan 7 Hari Terakhir</h2>
              <p className="font-body text-body-sm text-slate-500">Total omzet per hari (Rp)</p>
            </div>
            <BarChart3 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
          </div>

          <div className="h-44 sm:h-52 flex items-end gap-2 sm:gap-3" role="img" aria-label="Grafik omzet 7 hari terakhir">
            {weekly.map((day) => (
              <div key={day.label} className="flex-1 min-w-0 flex flex-col items-center gap-1.5 h-full">
                <span className="font-label text-label-sm text-slate-500 tabular-nums truncate w-full text-center">
                  {day.total > 0 ? formatRp(day.total) : '-'}
                </span>
                <div className="flex-1 w-full flex items-end">
                  <div
                    className={`w-full rounded-t transition-all duration-300 ${
                      day.isToday ? 'bg-emerald-600' : 'bg-emerald-200'
                    }`}
                    style={{ height: `${Math.max(4, (day.total / maxDaily) * 100)}%` }}
                    title={`${day.label}: ${formatRp(day.total)} (${day.count} transaksi)`}
                  />
                </div>
                <span
                  className={`font-label text-label-sm ${day.isToday ? 'text-emerald-700' : 'text-slate-500'}`}
                >
                  {day.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-md p-4 sm:p-gutter-lg flex flex-col gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-title-md text-slate-900">Perlu Tindakan</h2>
              <p className="font-body text-body-sm text-slate-500">
                {attentionCount === 0 ? 'Semua sudah beres.' : `${attentionCount} hal menunggu.`}
              </p>
            </div>
            <AlertTriangle
              className={`w-5 h-5 shrink-0 ${attentionCount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}
              aria-hidden="true"
            />
          </div>

          {attentionCount === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center py-6">
              <TrendingUp className="w-8 h-8 text-emerald-500" aria-hidden="true" />
              <p className="font-body text-body-sm text-slate-600">
                Stok aman dan tidak ada antrean sinkronisasi.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {lowStock.slice(0, 4).map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded border border-slate-200 bg-slate-50"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-md text-slate-800 truncate">
                      {product.name}
                    </span>
                    <span className="font-body text-body-sm text-slate-500 tabular-nums">
                      {product.base_unit} tersisa
                    </span>
                  </div>
                  <span
                    className={`font-headline text-title-md tabular-nums shrink-0 ${
                      product.stock_in_base_unit <= 0 ? 'text-red-600' : 'text-amber-700'
                    }`}
                  >
                    {product.stock_in_base_unit}
                  </span>
                </div>
              ))}
              {lowStock.length > 4 && (
                <p className="font-body text-body-sm text-slate-500">
                  +{lowStock.length - 4} produk lainnya perlu dicek.
                </p>
              )}

              <div
                className={`grid gap-2 pt-2 border-t border-slate-100 ${
                  canManageMaster ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {canManageMaster && (
                  <button
                    type="button"
                    onClick={() => onNavigate('master')}
                    className="inline-flex items-center justify-between gap-2 px-3 py-2 rounded border border-slate-200 bg-white hover:bg-slate-50 font-label text-label-md text-slate-700 transition-colors cursor-pointer"
                  >
                    <span>Periksa Stok</span>
                    <ArrowRight className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('riwayat')}
                  className="inline-flex items-center justify-between gap-2 px-3 py-2 rounded border border-slate-200 bg-white hover:bg-slate-50 font-label text-label-md text-slate-700 transition-colors cursor-pointer"
                >
                  <span>Lihat Antrean</span>
                  <ArrowRight className="w-4 h-4 text-amber-600" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
