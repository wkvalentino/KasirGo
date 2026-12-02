import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, Camera, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORIES,
  deleteProductById,
  findBarcodeConflict,
  formatRp,
  localDb,
  saveProductWithUnits,
} from '../db/localDb';
import {
  CatalogUnitRecord,
  Category,
  ProductRecord,
  ProductUnitInput,
} from '../types/pos';
import { CATEGORY_STYLES } from '../utils/categoryTheme';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface CatalogManagerProps {
  onNotify: (message: string, type?: 'success' | 'warning') => void;
  onProductDeleted?: (productId: string) => void;
}

interface UnitDraft {
  unit_id?: string;
  unit_name: string;
  conversion_rate: string;
  price: string;
  barcode: string;
  conflictMessage?: string;
}

function stripQtySuffix(label: string): string {
  const match = label.match(/^(.+?)\s*\(\d+\)$/);
  return match ? match[1].trim() : label;
}

export function CatalogManager({ onNotify, onProductDeleted }: CatalogManagerProps) {
  const products = useLiveQuery(
    () => localDb.products.filter((p) => p.is_deleted !== true).sortBy('name'),
    [],
    [] as ProductRecord[]
  );
  const catalogRows = useLiveQuery(
    () => localDb.catalog.filter((r) => r.is_deleted !== true).toArray(),
    [],
    [] as CatalogUnitRecord[]
  );

  const [activeCat, setActiveCat] = useState<string>('Semua');
  const [query, setQuery] = useState<string>('');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [cameraTargetRowIdx, setCameraTargetRowIdx] = useState<number | null>(null);

  const [prodName, setProdName] = useState<string>('');
  const [prodCat, setProdCat] = useState<Category>('Sembako');
  const [prodStock, setProdStock] = useState<string>('120');
  const [prodBaseUnit, setProdBaseUnit] = useState<string>('pcs');
  const [unitDrafts, setUnitDrafts] = useState<UnitDraft[]>([]);

  const drawerFormRef = useRef<HTMLFormElement>(null);

  const unitsByProduct = useMemo(() => {
    const map = new Map<string, CatalogUnitRecord[]>();
    for (const row of catalogRows) {
      const list = map.get(row.product_id) || [];
      list.push(row);
      map.set(row.product_id, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.conversion_rate - b.conversion_rate);
    }
    return map;
  }, [catalogRows]);

  useEffect(() => {
    if (!isDrawerOpen || cameraTargetRowIdx !== null) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [cameraTargetRowIdx, isDrawerOpen]);

  const q = query.trim().toLowerCase();
  const filteredRows = useMemo(() => {
    return products.filter((item) => {
      const matchCat = activeCat === 'Semua' || item.category === activeCat;
      if (!matchCat) return false;
      if (!q) return true;
      const units = unitsByProduct.get(item.id) || [];
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        units.some((u) => u.barcode.toLowerCase().includes(q))
      );
    });
  }, [activeCat, products, q, unitsByProduct]);

  const validateBarcodeForRow = async (
    idx: number,
    barcodeValue: string,
    excludeProductId: string | null
  ) => {
    const clean = barcodeValue.trim();
    if (!clean) {
      setUnitDrafts((prev) =>
        prev.map((row, i) => (i === idx ? { ...row, conflictMessage: undefined } : row))
      );
      return;
    }

    const conflict = await findBarcodeConflict(clean, excludeProductId);
    setUnitDrafts((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        return {
          ...row,
          conflictMessage: conflict
            ? `Barcode sudah dipakai "${conflict.product_name}" (${conflict.unit_name}).`
            : undefined,
        };
      })
    );
  };

  const openAddDrawer = () => {
    setEditingProductId(null);
    setConfirmDelete(false);
    setFormError(null);
    setProdName('');
    setProdCat('Sembako');
    setProdStock('120');
    setProdBaseUnit('pcs');
    setUnitDrafts([
      {
        unit_name: 'Pcs',
        conversion_rate: '1',
        price: '3100',
        barcode: `899${Math.floor(1000000000 + Math.random() * 8999999999)}`,
      },
      {
        unit_name: 'Dus',
        conversion_rate: '40',
        price: '118000',
        barcode: '',
      },
    ]);
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (item: ProductRecord) => {
    const units = unitsByProduct.get(item.id) || [];
    setEditingProductId(item.id);
    setConfirmDelete(false);
    setFormError(null);
    setProdName(item.name);
    setProdCat(item.category);
    setProdStock(String(item.stock_in_base_unit));
    setProdBaseUnit(item.base_unit);
    setUnitDrafts(
      units.length > 0
        ? units.map((u) => ({
            unit_id: u.unit_id,
            unit_name: stripQtySuffix(u.unit_name),
            conversion_rate: String(u.conversion_rate),
            price: String(u.price),
            barcode: u.barcode,
          }))
        : [{ unit_name: 'Pcs', conversion_rate: '1', price: '0', barcode: '' }]
    );
    setIsDrawerOpen(true);
  };

  const handleAddUnitRow = () => {
    setUnitDrafts((prev) => [
      ...prev,
      { unit_name: '', conversion_rate: '10', price: '', barcode: '' },
    ]);
  };

  const handleRemoveUnitRow = (idx: number) => {
    if (unitDrafts.length <= 1) return;
    setUnitDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateUnitDraft = (idx: number, field: keyof UnitDraft, value: string) => {
    setFormError(null);
    setUnitDrafts((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
    if (field === 'barcode') {
      void validateBarcodeForRow(idx, value, editingProductId);
    }
  };

  const handleBarcodeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const form = drawerFormRef.current;
      if (!form) return;
      const focusables = Array.from(
        form.querySelectorAll<HTMLElement>(
          'input:not([disabled]), select:not([disabled]), button[type="submit"]'
        )
      );
      const currentIdx = focusables.indexOf(e.currentTarget);
      if (currentIdx !== -1 && currentIdx + 1 < focusables.length) {
        focusables[currentIdx + 1].focus();
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = prodName.trim();
    if (!trimmedName) return;

    const hasConflict = unitDrafts.some((u) => Boolean(u.conflictMessage));
    if (hasConflict) {
      const firstConflict = unitDrafts.find((u) => u.conflictMessage)?.conflictMessage;
      setFormError(firstConflict || 'Terdapat duplikasi barcode.');
      return;
    }

    const units: ProductUnitInput[] = unitDrafts
      .map((row) => {
        const uName = row.unit_name.trim();
        if (!uName) return null;
        const rate = Math.max(1, parseInt(row.conversion_rate, 10) || 1);
        const price = Math.max(0, parseInt(row.price, 10) || 0);
        const label = rate > 1 && !uName.includes('(') ? `${uName} (${rate})` : uName;
        return {
          unit_id: row.unit_id,
          unit_name: label,
          conversion_rate: rate,
          price,
          barcode: row.barcode.trim(),
        } as ProductUnitInput;
      })
      .filter((x): x is ProductUnitInput => x !== null);

    if (units.length === 0) {
      setFormError('Minimal harus ada 1 satuan jual yang diisi.');
      return;
    }

    try {
      await saveProductWithUnits({
        id: editingProductId,
        name: trimmedName,
        category: prodCat,
        base_unit: prodBaseUnit,
        stock_in_base_unit: parseInt(prodStock, 10) || 0,
        units,
      });
      onNotify(
        editingProductId
          ? `Perubahan "${trimmedName}" disimpan ke katalog lokal.`
          : `"${trimmedName}" ditambahkan ke Master Barang.`
      );
      setIsDrawerOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    }
  };

  const handleDelete = async () => {
    if (!editingProductId) return;
    await deleteProductById(editingProductId);
    onProductDeleted?.(editingProductId);
    setIsDrawerOpen(false);
    setConfirmDelete(false);
    onNotify('Barang dihapus dari katalog lokal.');
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md sm:gap-gutter-lg">
      {/* Page Header + Primary Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className="font-headline text-headline-md sm:text-headline-lg text-slate-900">
            Master Barang &amp; Stok
          </h1>
          <p className="font-body text-body-sm sm:text-body-md text-slate-600">
            Kelola stok satuan dasar, konversi multi-satuan, dan input scan barcode laptop atau HP.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddDrawer}
          className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded font-label text-label-md sm:text-label-lg transition-colors duration-100 whitespace-nowrap cursor-pointer min-h-[44px]"
        >
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Tambah Barang</span>
        </button>
      </div>

      {/* Search & Category Filter Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-slate-200 rounded-md p-3">
        <label className="relative flex items-center flex-1 min-w-0 bg-white border border-slate-200 focus-within:border-emerald-600 rounded-md px-3 py-2 transition-colors duration-100">
          <span className="sr-only">Cari barang atau barcode</span>
          <Search className="w-5 h-5 text-emerald-600 mr-2 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama barang, barcode satuan, atau kategori..."
            className="w-full min-w-0 border-0 bg-transparent p-0 font-body text-body-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0"
          />
        </label>

        <div
          className="flex items-center lg:flex-wrap gap-1.5 overflow-x-auto pb-1 lg:pb-0"
          role="group"
          aria-label="Filter kategori"
        >
          <button
            type="button"
            onClick={() => setActiveCat('Semua')}
            className={`px-3 py-1.5 rounded-full font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-100 ${
              activeCat === 'Semua'
                ? 'bg-slate-900 text-white border border-slate-900'
                : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
            }`}
          >
            Semua
          </button>
          {CATEGORIES.map((cat) => {
            const isActive = activeCat === cat;
            const style = CATEGORY_STYLES[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCat(cat)}
                className={`group inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm ${
                  isActive ? style.pillActive : style.pillIdle
                }`}
              >
                <span className="w-5 h-5 rounded-full overflow-hidden border border-white/60 shrink-0 bg-white">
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

      {/* Mobile Responsive Card List (< md) — Zero cramped table cells */}
      <div className="flex flex-col gap-2.5 md:hidden">
        {filteredRows.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-md p-8 text-center">
            <p className="font-title text-title-md text-slate-900 mb-1">
              Tidak ada barang yang cocok
            </p>
            <p className="font-body text-body-sm text-slate-600">
              Ubah kata kunci pencarian atau tambahkan barang baru.
            </p>
          </div>
        ) : (
          filteredRows.map((item) => {
            const units = unitsByProduct.get(item.id) || [];
            const primaryBarcode = units[0]?.barcode || '-';
            const isLow = item.stock_in_base_unit > 0 && item.stock_in_base_unit <= 20;
            const isOut = item.stock_in_base_unit <= 0;
            const catStyle = CATEGORY_STYLES[item.category];

            return (
              <div
                key={item.id}
                className={`group bg-white border border-slate-200 ${catStyle.cardHover} rounded-md overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
              >
                <div className={`h-1.5 w-full ${catStyle.accentBar}`} />
                <div className="p-3 flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-12 h-12 rounded-lg overflow-hidden border shrink-0 ${catStyle.borderColor} ${catStyle.softBg}`}
                      >
                        <img
                          src={catStyle.image}
                          alt={item.category}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-110"
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-title text-title-md text-slate-900 truncate group-hover:text-emerald-800 transition-colors">
                          {item.name}
                        </h3>
                        <p className="font-mono text-mono-sm text-slate-500 tabular-nums">
                          {primaryBarcode}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditDrawer(item)}
                      aria-label={`Edit ${item.name}`}
                      className="inline-flex items-center justify-center w-10 h-10 rounded border border-slate-200 bg-slate-50 hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 hover:scale-105 text-slate-700 shrink-0 cursor-pointer transition-all duration-150"
                    >
                      <Edit3 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-body-sm">
                    <span className={`font-label text-label-sm ${catStyle.textColor}`}>
                      {item.category}
                    </span>
                    <span
                      className={`font-label text-label-sm tabular-nums ${
                        isOut ? 'text-red-600' : isLow ? 'text-amber-700' : 'text-slate-700'
                      }`}
                    >
                      Stok: {item.stock_in_base_unit} {item.base_unit}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                    {units.map((u) => (
                      <span
                        key={u.unit_id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-slate-50 border border-slate-200 font-label text-label-sm text-slate-800 tabular-nums"
                      >
                        <span className="text-slate-500">{u.unit_name} =</span>
                        <span className="font-semibold text-emerald-700">{formatRp(u.price)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Data Table (md+) */}
      <div className="hidden md:block bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-4 py-3 font-label text-label-md text-slate-600 whitespace-nowrap">
                  Nama Barang
                </th>
                <th className="px-4 py-3 font-label text-label-md text-slate-600 whitespace-nowrap">
                  Kategori
                </th>
                <th className="px-4 py-3 font-label text-label-md text-slate-600 whitespace-nowrap">
                  Stok Dasar
                </th>
                <th className="px-4 py-3 font-label text-label-md text-slate-600 whitespace-nowrap">
                  Konversi Satuan &amp; Harga Jual
                </th>
                <th className="px-4 py-3 font-label text-label-md text-slate-600 text-right whitespace-nowrap">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center">
                    <p className="font-title text-title-md text-slate-900 mb-1">
                      Tidak ada barang yang cocok
                    </p>
                    <p className="font-body text-body-sm text-slate-600">
                      Ubah kata kunci pencarian atau tambahkan barang baru.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRows.map((item) => {
                  const units = unitsByProduct.get(item.id) || [];
                  const primaryBarcode = units[0]?.barcode || '-';
                  const isLow = item.stock_in_base_unit > 0 && item.stock_in_base_unit <= 20;
                  const isOut = item.stock_in_base_unit <= 0;
                  const catStyle = CATEGORY_STYLES[item.category];

                  return (
                    <tr key={item.id} className="group hover:bg-emerald-50/40 transition-colors duration-150">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-11 h-11 rounded-lg overflow-hidden border shrink-0 shadow-2xs ${catStyle.borderColor} ${catStyle.softBg}`}
                          >
                            <img
                              src={catStyle.image}
                              alt={item.category}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-110"
                            />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-md text-slate-900 group-hover:text-emerald-800 transition-colors">
                              {item.name}
                            </span>
                            <span className="font-mono text-mono-sm text-slate-500 tabular-nums">
                              {primaryBarcode}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm ${catStyle.softBg} ${catStyle.textColor} border ${catStyle.borderColor}`}>
                          {item.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`font-label text-label-md tabular-nums ${
                            isOut ? 'text-red-600' : isLow ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {item.stock_in_base_unit} {item.base_unit}
                          {isOut ? ' (Habis)' : isLow ? ' (Menipis)' : ''}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {units.map((u) => (
                            <span
                              key={u.unit_id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-slate-50 border border-slate-200 font-label text-label-sm text-slate-900 tabular-nums whitespace-nowrap"
                            >
                              <span className="text-slate-500">{u.unit_name} =</span>
                              <span className="text-emerald-700 font-semibold">
                                {formatRp(u.price)}
                              </span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(item)}
                          aria-label={`Edit ${item.name}`}
                          className="inline-flex items-center justify-center w-9 h-9 rounded border border-slate-200 bg-white hover:border-emerald-600 text-slate-600 hover:text-emerald-700 transition-colors duration-100 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-Over Drawer: Tambah / Edit Barang Multi-Satuan */}
      {isDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-title"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/45"
        >
          <div className="w-full max-w-xl bg-white h-full border-l border-slate-200 flex flex-col justify-between overflow-y-auto">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50">
              <h2 id="drawer-title" className="font-headline text-headline-md text-slate-900">
                {editingProductId ? 'Edit Barang & Multi-Satuan' : 'Tambah Barang Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Tutup panel"
                className="w-9 h-9 rounded border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>

            <form
              ref={drawerFormRef}
              onSubmit={(e) => void handleSubmit(e)}
              className="flex-1 p-4 sm:p-6 flex flex-col gap-5"
            >
              {formError && (
                <div className="flex items-start gap-2 p-3 rounded bg-red-50 border border-red-200 text-red-800 font-label text-label-md">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="input-prod-name" className="font-label text-label-md text-slate-900">
                  Nama Barang
                </label>
                <input
                  id="input-prod-name"
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="Contoh: Susu Kental Manis Frisian Flag"
                  className="rounded border border-slate-200 bg-white px-3 py-2 font-body text-body-md text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="input-prod-cat" className="font-label text-label-md text-slate-900">
                    Kategori
                  </label>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-9 h-9 rounded border overflow-hidden shrink-0 ${CATEGORY_STYLES[prodCat].borderColor} ${CATEGORY_STYLES[prodCat].softBg}`}
                    >
                      <img
                        src={CATEGORY_STYLES[prodCat].image}
                        alt={prodCat}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <select
                      id="input-prod-cat"
                      value={prodCat}
                      onChange={(e) => setProdCat(e.target.value as Category)}
                      className="flex-1 min-w-0 rounded border border-slate-200 bg-white px-3 py-2 font-body text-body-md text-slate-900 focus:border-emerald-600 focus:outline-none"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="input-prod-stock" className="font-label text-label-md text-slate-900">
                    {editingProductId ? 'Stok Saat Ini' : 'Stok Awal'}
                  </label>
                  <input
                    id="input-prod-stock"
                    type="number"
                    required
                    min={0}
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="rounded border border-slate-200 bg-white px-3 py-2 font-body text-body-md text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="input-prod-baseunit"
                    className="font-label text-label-md text-slate-900"
                  >
                    Satuan Dasar
                  </label>
                  <input
                    id="input-prod-baseunit"
                    type="text"
                    required
                    value={prodBaseUnit}
                    onChange={(e) => setProdBaseUnit(e.target.value)}
                    className="rounded border border-slate-200 bg-white px-3 py-2 font-body text-body-md text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Multi-Unit Conversions & Barcodes (Responsive grid-cols-2 on mobile, grid-cols-12 on sm+) */}
              <div className="flex flex-col gap-3 pt-3 border-t border-slate-200">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-slate-900">
                      Konversi Satuan &amp; Barcode
                    </span>
                    <span className="font-body text-body-sm text-slate-500">
                      Scan USB/Kamera aman tanpa auto-submit saat Enter.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddUnitRow}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 font-label text-label-sm text-emerald-800 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tambah Satuan</span>
                  </button>
                </div>

                <div className="flex flex-col gap-2.5">
                  {unitDrafts.map((row, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-2 bg-slate-50 border border-slate-200 rounded p-3"
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                        <div className="col-span-1 sm:col-span-3">
                          <label className="font-label text-label-sm text-slate-600 block mb-0.5">
                            Satuan
                          </label>
                          <input
                            type="text"
                            value={row.unit_name}
                            onChange={(e) =>
                              handleUpdateUnitDraft(idx, 'unit_name', e.target.value)
                            }
                            placeholder="Renceng"
                            required={idx === 0}
                            className="w-full rounded-sm border border-slate-200 bg-white px-2 py-1.5 font-body text-body-sm focus:border-emerald-600 focus:outline-none"
                          />
                        </div>

                        <div className="col-span-1 sm:col-span-2">
                          <label className="font-label text-label-sm text-slate-600 block mb-0.5">
                            Isi
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={row.conversion_rate}
                            onChange={(e) =>
                              handleUpdateUnitDraft(idx, 'conversion_rate', e.target.value)
                            }
                            placeholder="10"
                            required={idx === 0}
                            className="w-full rounded-sm border border-slate-200 bg-white px-2 py-1.5 font-body text-body-sm tabular-nums focus:border-emerald-600 focus:outline-none"
                          />
                        </div>

                        <div className="col-span-2 sm:col-span-3">
                          <label className="font-label text-label-sm text-slate-600 block mb-0.5">
                            Harga (Rp)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={row.price}
                            onChange={(e) => handleUpdateUnitDraft(idx, 'price', e.target.value)}
                            placeholder="14000"
                            required={idx === 0}
                            className="w-full rounded-sm border border-slate-200 bg-white px-2 py-1.5 font-body text-body-sm tabular-nums focus:border-emerald-600 focus:outline-none"
                          />
                        </div>

                        <div
                          className={`col-span-2 ${
                            unitDrafts.length > 1 ? 'sm:col-span-4' : 'sm:col-span-4'
                          }`}
                        >
                          <label className="font-label text-label-sm text-slate-600 block mb-0.5">
                            Barcode
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={row.barcode}
                              onChange={(e) =>
                                handleUpdateUnitDraft(idx, 'barcode', e.target.value)
                              }
                              onKeyDown={handleBarcodeKeyDown}
                              placeholder="Scan..."
                              required={idx === 0}
                              className={`w-full min-w-0 rounded-sm border bg-white px-2 py-1.5 font-mono text-mono-sm tabular-nums focus:outline-none ${
                                row.conflictMessage
                                  ? 'border-red-500 focus:border-red-500'
                                  : 'border-slate-200 focus:border-emerald-600'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => setCameraTargetRowIdx(idx)}
                              aria-label="Scan barcode dengan kamera"
                              title="Scan barcode dengan kamera laptop / HP"
                              className="w-9 h-9 rounded-sm border border-sky-200 bg-sky-50 hover:bg-sky-100 flex items-center justify-center text-sky-700 shrink-0 cursor-pointer"
                            >
                              <Camera className="w-4 h-4" aria-hidden="true" />
                            </button>
                            {unitDrafts.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveUnitRow(idx)}
                                aria-label="Hapus satuan"
                                className="w-9 h-9 rounded-sm border border-slate-200 bg-white text-slate-500 hover:text-red-600 flex items-center justify-center shrink-0 cursor-pointer"
                              >
                                <X className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {row.conflictMessage && (
                        <p className="font-label text-label-sm text-red-600 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{row.conflictMessage}</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-auto pt-4 border-t border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  {editingProductId &&
                    (confirmDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDelete()}
                          className="px-3 py-2 rounded bg-red-600 text-white font-label text-label-md cursor-pointer"
                        >
                          Ya, Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="px-2.5 py-2 rounded border border-slate-200 font-label text-label-md text-slate-600 cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded border border-slate-200 text-red-600 hover:bg-red-50 font-label text-label-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    ))}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(false)}
                    className="px-4 py-2 rounded border border-slate-200 bg-white hover:bg-slate-50 font-label text-label-md text-slate-800 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded bg-emerald-600 hover:bg-emerald-700 font-label text-label-lg text-white cursor-pointer"
                  >
                    Simpan Barang
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Camera Barcode Scanner for Catalog Unit Input */}
      <BarcodeScannerModal
        isOpen={cameraTargetRowIdx !== null}
        title="Scan Barcode Satuan Barang"
        onDetected={(code) => {
          if (cameraTargetRowIdx !== null) {
            handleUpdateUnitDraft(cameraTargetRowIdx, 'barcode', code);
          }
          setCameraTargetRowIdx(null);
        }}
        onClose={() => setCameraTargetRowIdx(null)}
      />
    </main>
  );
}
