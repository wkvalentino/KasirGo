import Dexie, { Table } from 'dexie';
import {
  CartItem,
  CatalogUnitRecord,
  Category,
  HeldCartRecord,
  PaymentMethod,
  ProductRecord,
  ProductUnitInput,
  SyncMetaRecord,
  TransactionItem,
  TransactionRecord,
} from '../types/pos';

export const CATEGORIES: readonly Category[] = [
  'Sembako',
  'Minuman',
  'Makanan Ringan',
  'Rokok',
  'Kebutuhan Rumah',
] as const;

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRp(amount: number): string {
  return rupiahFormatter.format(Math.round(amount));
}

export function formatDots(amount: number): string {
  return Math.round(amount).toLocaleString('id-ID');
}

export function formatTimeID(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

export function formatDateTimeID(iso: string): string {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

class PosKelontongDB extends Dexie {
  products!: Table<ProductRecord, string>;
  catalog!: Table<CatalogUnitRecord, string>;
  transactions!: Table<TransactionRecord, string>;
  heldCarts!: Table<HeldCartRecord, string>;
  syncMeta!: Table<SyncMetaRecord, string>;

  constructor() {
    super('pos_kelontong_berkah_db');
    this.version(1).stores({
      products: 'id, name, category, updated_at',
      catalog: 'unit_id, product_id, product_name, category, barcode, is_primary, updated_at',
      transactions: 'id, idempotency_key, receipt_number, created_at, status',
      heldCarts: 'id, created_at',
      syncMeta: 'key',
    });
  }
}

export const localDb = new PosKelontongDB();

interface SeedProductDef {
  id: string;
  name: string;
  category: Category;
  base_unit: string;
  stock_in_base_unit: number;
  units: { unit_id: string; unit_name: string; conversion_rate: number; price: number; barcode: string }[];
}

const SEED_PRODUCTS: SeedProductDef[] = [
  {
    id: 'sku-1',
    name: 'Indomie Goreng Original',
    category: 'Sembako',
    base_unit: 'pcs',
    stock_in_base_unit: 240,
    units: [
      { unit_id: 'sku-1-u1', unit_name: 'Pcs', conversion_rate: 1, price: 3100, barcode: '8998866200011' },
      { unit_id: 'sku-1-u2', unit_name: 'Renceng (5)', conversion_rate: 5, price: 14000, barcode: '8998866200015' },
      { unit_id: 'sku-1-u3', unit_name: 'Dus (40)', conversion_rate: 40, price: 118000, barcode: '8998866200040' },
    ],
  },
  {
    id: 'sku-2',
    name: 'Kopi Kapal Api Special',
    category: 'Minuman',
    base_unit: 'renceng',
    stock_in_base_unit: 85,
    units: [
      { unit_id: 'sku-2-u1', unit_name: 'Renceng (10)', conversion_rate: 1, price: 18500, barcode: '8991002101012' },
      { unit_id: 'sku-2-u2', unit_name: 'Dus (12)', conversion_rate: 12, price: 215000, barcode: '8991002101128' },
    ],
  },
  {
    id: 'sku-3',
    name: 'Minyak Goreng Bimoli 1L',
    category: 'Sembako',
    base_unit: 'pcs',
    stock_in_base_unit: 42,
    units: [
      { unit_id: 'sku-3-u1', unit_name: 'Pcs', conversion_rate: 1, price: 38000, barcode: '8992696401129' },
      { unit_id: 'sku-3-u2', unit_name: 'Dus (12)', conversion_rate: 12, price: 448000, barcode: '8992696401120' },
    ],
  },
  {
    id: 'sku-4',
    name: 'Beras Ramos Setra 5kg',
    category: 'Sembako',
    base_unit: 'karung',
    stock_in_base_unit: 18,
    units: [
      { unit_id: 'sku-4-u1', unit_name: 'Karung (5kg)', conversion_rate: 1, price: 74500, barcode: '8993115002014' },
    ],
  },
  {
    id: 'sku-5',
    name: 'Teh Pucuk Harum 350ml',
    category: 'Minuman',
    base_unit: 'pcs',
    stock_in_base_unit: 156,
    units: [
      { unit_id: 'sku-5-u1', unit_name: 'Pcs', conversion_rate: 1, price: 3500, barcode: '8996001600269' },
      { unit_id: 'sku-5-u2', unit_name: 'Dus (24)', conversion_rate: 24, price: 78000, barcode: '8996001600245' },
    ],
  },
  {
    id: 'sku-6',
    name: 'Aqua Air Mineral 600ml',
    category: 'Minuman',
    base_unit: 'pcs',
    stock_in_base_unit: 192,
    units: [
      { unit_id: 'sku-6-u1', unit_name: 'Pcs', conversion_rate: 1, price: 3500, barcode: '8886008101053' },
      { unit_id: 'sku-6-u2', unit_name: 'Dus (24)', conversion_rate: 24, price: 72000, barcode: '8886008101244' },
    ],
  },
  {
    id: 'sku-7',
    name: 'Gula Pasir Gulaku 1kg',
    category: 'Sembako',
    base_unit: 'pcs',
    stock_in_base_unit: 64,
    units: [
      { unit_id: 'sku-7-u1', unit_name: 'Pcs', conversion_rate: 1, price: 17500, barcode: '8993053131120' },
      { unit_id: 'sku-7-u2', unit_name: 'Dus (24)', conversion_rate: 24, price: 412000, barcode: '8993053131243' },
    ],
  },
  {
    id: 'sku-8',
    name: 'Chitato Sapi Panggang 68g',
    category: 'Makanan Ringan',
    base_unit: 'pcs',
    stock_in_base_unit: 54,
    units: [
      { unit_id: 'sku-8-u1', unit_name: 'Pcs', conversion_rate: 1, price: 11500, barcode: '8996001300121' },
      { unit_id: 'sku-8-u2', unit_name: 'Dus (30)', conversion_rate: 30, price: 330000, barcode: '8996001300305' },
    ],
  },
  {
    id: 'sku-9',
    name: 'Sampoerna A Mild 16',
    category: 'Rokok',
    base_unit: 'bks',
    stock_in_base_unit: 75,
    units: [
      { unit_id: 'sku-9-u1', unit_name: 'Pcs', conversion_rate: 1, price: 33500, barcode: '8999909001615' },
      { unit_id: 'sku-9-u2', unit_name: 'Slop (10)', conversion_rate: 10, price: 328000, barcode: '8999909001610' },
    ],
  },
  {
    id: 'sku-10',
    name: 'Gudang Garam Surya 12',
    category: 'Rokok',
    base_unit: 'bks',
    stock_in_base_unit: 90,
    units: [
      { unit_id: 'sku-10-u1', unit_name: 'Pcs', conversion_rate: 1, price: 25500, barcode: '8998989100124' },
      { unit_id: 'sku-10-u2', unit_name: 'Slop (10)', conversion_rate: 10, price: 249000, barcode: '8998989100100' },
    ],
  },
  {
    id: 'sku-11',
    name: 'Sunlight Jeruk Nipis 755ml',
    category: 'Kebutuhan Rumah',
    base_unit: 'pcs',
    stock_in_base_unit: 36,
    units: [
      { unit_id: 'sku-11-u1', unit_name: 'Pcs', conversion_rate: 1, price: 16500, barcode: '8999999502348' },
      { unit_id: 'sku-11-u2', unit_name: 'Dus (12)', conversion_rate: 12, price: 192000, barcode: '8999999502126' },
    ],
  },
  {
    id: 'sku-12',
    name: 'Biskuit Roma Kelapa 300g',
    category: 'Makanan Ringan',
    base_unit: 'pcs',
    stock_in_base_unit: 48,
    units: [
      { unit_id: 'sku-12-u1', unit_name: 'Pcs', conversion_rate: 1, price: 10500, barcode: '8996001300510' },
      { unit_id: 'sku-12-u2', unit_name: 'Dus (30)', conversion_rate: 30, price: 305000, barcode: '8996001300530' },
    ],
  },
];

const SEED_TRANSACTIONS: TransactionRecord[] = [
  {
    id: 'trx-seed-1',
    idempotency_key: '11111111-1111-4111-8111-111111111101',
    receipt_number: 'TKB-20261130-001',
    created_at: '2026-11-30T08:15:00+07:00',
    cashier: 'Budi',
    items: [
      {
        product_id: 'sku-4',
        unit_id: 'sku-4-u1',
        name: 'Beras Ramos Setra 5kg',
        unit_name: 'Karung (5kg)',
        conversion_rate: 1,
        price: 74500,
        qty: 1,
        line_total: 74500,
      },
      {
        product_id: 'sku-7',
        unit_id: 'sku-7-u1',
        name: 'Gula Pasir Gulaku 1kg',
        unit_name: 'Pcs',
        conversion_rate: 1,
        price: 17500,
        qty: 2,
        line_total: 35000,
      },
    ],
    subtotal: 109500,
    discount: 0,
    total: 109500,
    payment_method: 'tunai',
    cash_received: 120000,
    change: 10500,
    status: 'SYNCED',
  },
  {
    id: 'trx-seed-2',
    idempotency_key: '11111111-1111-4111-8111-111111111102',
    receipt_number: 'TKB-20261130-002',
    created_at: '2026-11-30T09:04:00+07:00',
    cashier: 'Budi',
    items: [
      {
        product_id: 'sku-9',
        unit_id: 'sku-9-u1',
        name: 'Sampoerna A Mild 16',
        unit_name: 'Pcs',
        conversion_rate: 1,
        price: 33500,
        qty: 2,
        line_total: 67000,
      },
      {
        product_id: 'sku-6',
        unit_id: 'sku-6-u1',
        name: 'Aqua Air Mineral 600ml',
        unit_name: 'Pcs',
        conversion_rate: 1,
        price: 3500,
        qty: 3,
        line_total: 10500,
      },
    ],
    subtotal: 77500,
    discount: 0,
    total: 77500,
    payment_method: 'qris',
    cash_received: 77500,
    change: 0,
    status: 'SYNCED',
  },
  {
    id: 'trx-seed-3',
    idempotency_key: '11111111-1111-4111-8111-111111111103',
    receipt_number: 'TKB-20261130-003',
    created_at: '2026-11-30T09:42:00+07:00',
    cashier: 'Budi',
    items: [
      {
        product_id: 'sku-1',
        unit_id: 'sku-1-u3',
        name: 'Indomie Goreng Original',
        unit_name: 'Dus (40)',
        conversion_rate: 40,
        price: 118000,
        qty: 1,
        line_total: 118000,
      },
      {
        product_id: 'sku-11',
        unit_id: 'sku-11-u1',
        name: 'Sunlight Jeruk Nipis 755ml',
        unit_name: 'Pcs',
        conversion_rate: 1,
        price: 16500,
        qty: 1,
        line_total: 16500,
      },
    ],
    subtotal: 134500,
    discount: 4500,
    total: 130000,
    payment_method: 'tunai',
    cash_received: 150000,
    change: 20000,
    status: 'SYNCED',
  },
];

export const INITIAL_DEMO_CART: CartItem[] = [
  { product_id: 'sku-3', unit_id: 'sku-3-u1', qty: 2 },
  { product_id: 'sku-1', unit_id: 'sku-1-u1', qty: 5 },
  { product_id: 'sku-2', unit_id: 'sku-2-u1', qty: 2 },
  { product_id: 'sku-5', unit_id: 'sku-5-u1', qty: 4 },
];

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const count = await localDb.catalog.count();
    if (count > 0) return;

    const now = new Date().toISOString();
    const productRows: ProductRecord[] = [];
    const catalogRows: CatalogUnitRecord[] = [];

    for (const p of SEED_PRODUCTS) {
      productRows.push({
        id: p.id,
        name: p.name,
        category: p.category,
        base_unit: p.base_unit,
        stock_in_base_unit: p.stock_in_base_unit,
        updated_at: now,
      });

      p.units.forEach((u, idx) => {
        catalogRows.push({
          unit_id: u.unit_id,
          product_id: p.id,
          product_name: p.name,
          category: p.category,
          unit_name: u.unit_name,
          conversion_rate: u.conversion_rate,
          price: u.price,
          barcode: u.barcode,
          base_unit: p.base_unit,
          stock_in_base_unit: p.stock_in_base_unit,
          is_primary: idx === 0,
          updated_at: now,
        });
      });
    }

    await localDb.transaction(
      'rw',
      [localDb.products, localDb.catalog, localDb.transactions, localDb.syncMeta],
      async () => {
        const recheck = await localDb.catalog.count();
        if (recheck > 0) return;
        await localDb.products.bulkPut(productRows);
        await localDb.catalog.bulkPut(catalogRows);
        await localDb.transactions.bulkPut(SEED_TRANSACTIONS);
        await localDb.syncMeta.put({ key: 'last_sync', value: now });
      }
    );
  })();
  return seedPromise;
}

export async function findBarcodeConflict(
  barcode: string,
  excludeProductId?: string | null
): Promise<CatalogUnitRecord | undefined> {
  const clean = barcode.trim();
  if (!clean) return undefined;
  const matches = await localDb.catalog.where('barcode').equals(clean).toArray();
  return matches.find((m) => !excludeProductId || m.product_id !== excludeProductId);
}

export async function saveProductWithUnits(input: {
  id?: string | null;
  name: string;
  category: Category;
  base_unit: string;
  stock_in_base_unit: number;
  units: ProductUnitInput[];
}): Promise<ProductRecord> {
  const productId = input.id || `sku-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  // Check duplicate barcodes across other products in localDb.catalog
  for (const unit of input.units) {
    if (unit.barcode.trim()) {
      const conflict = await findBarcodeConflict(unit.barcode.trim(), productId);
      if (conflict) {
        throw new Error(
          `Barcode ${unit.barcode.trim()} sudah digunakan oleh "${conflict.product_name}" (${conflict.unit_name}).`
        );
      }
    }
  }

  // Check duplicate barcodes within the submitted units themselves
  const seenLocal = new Set<string>();
  for (const unit of input.units) {
    const code = unit.barcode.trim();
    if (!code) continue;
    if (seenLocal.has(code)) {
      throw new Error(`Barcode ${code} tidak boleh duplikat di dalam satu produk.`);
    }
    seenLocal.add(code);
  }

  const productRecord: ProductRecord = {
    id: productId,
    name: input.name.trim(),
    category: input.category,
    base_unit: input.base_unit.trim() || 'pcs',
    stock_in_base_unit: Math.max(0, Math.round(input.stock_in_base_unit)),
    updated_at: now,
  };

  const catalogRecords: CatalogUnitRecord[] = input.units.map((u, idx) => ({
    unit_id: u.unit_id || `${productId}-u${idx + 1}-${crypto.randomUUID().slice(0, 4)}`,
    product_id: productId,
    product_name: productRecord.name,
    category: productRecord.category,
    unit_name: u.unit_name.trim(),
    conversion_rate: Math.max(1, Math.round(u.conversion_rate)),
    price: Math.max(0, Math.round(u.price)),
    barcode: u.barcode.trim(),
    base_unit: productRecord.base_unit,
    stock_in_base_unit: productRecord.stock_in_base_unit,
    is_primary: idx === 0,
    updated_at: now,
  }));

  await localDb.transaction('rw', [localDb.products, localDb.catalog], async () => {
    await localDb.products.put(productRecord);
    await localDb.catalog.where('product_id').equals(productId).delete();
    await localDb.catalog.bulkPut(catalogRecords);
  });

  return productRecord;
}

export async function deleteProductById(productId: string): Promise<void> {
  await localDb.transaction('rw', [localDb.products, localDb.catalog], async () => {
    await localDb.products.delete(productId);
    await localDb.catalog.where('product_id').equals(productId).delete();
  });
}

export async function recordOfflineCheckout(params: {
  items: TransactionItem[];
  subtotal: number;
  discount: number;
  total: number;
  payment_method: PaymentMethod;
  cash_received: number;
  change: number;
  cashier?: string;
}): Promise<TransactionRecord> {
  const now = new Date();
  const iso = now.toISOString();
  const dateStamp = iso.slice(0, 10).replace(/-/g, '');
  const id = `trx-${crypto.randomUUID()}`;
  const idempotencyKey = crypto.randomUUID();

  return localDb.transaction(
    'rw',
    [localDb.transactions, localDb.products, localDb.catalog],
    async () => {
      const existingCount = await localDb.transactions.count();
      const seq = String(existingCount + 1).padStart(3, '0');

      const transactionRecord: TransactionRecord = {
        id,
        idempotency_key: idempotencyKey,
        receipt_number: `TKB-${dateStamp}-${seq}`,
        created_at: iso,
        cashier: params.cashier || 'Budi',
        items: params.items,
        subtotal: params.subtotal,
        discount: params.discount,
        total: params.total,
        payment_method: params.payment_method,
        cash_received: params.cash_received,
        change: params.change,
        status: 'UNSYNCED',
      };

      // Atomic stock deduction: deducted_stock = item.qty * item.conversion_rate
      const deductionsByProduct = new Map<string, number>();
      for (const item of params.items) {
        const deducted = item.qty * item.conversion_rate;
        deductionsByProduct.set(
          item.product_id,
          (deductionsByProduct.get(item.product_id) || 0) + deducted
        );
      }

      for (const [productId, deductedStock] of deductionsByProduct.entries()) {
        const prod = await localDb.products.get(productId);
        const currentStock = prod?.stock_in_base_unit ?? 0;
        const nextStock = Math.max(0, currentStock - deductedStock);

        if (prod) {
          await localDb.products.update(productId, {
            stock_in_base_unit: nextStock,
            updated_at: iso,
          });
        }
        await localDb.catalog
          .where('product_id')
          .equals(productId)
          .modify({
            stock_in_base_unit: nextStock,
            updated_at: iso,
          });
      }

      await localDb.transactions.put(transactionRecord);
      return transactionRecord;
    }
  );
}
