import { localDb } from '../db/localDb';
import { CatalogUnitRecord, Category, ProductRecord, TransactionRecord } from '../types/pos';
import { supabase, supabaseAnonKey, supabaseUrl, isSupabaseConfigured } from './supabaseClient';

export interface PushSyncResult {
  syncedCount: number;
  mode: 'cloud' | 'demo';
  error?: string;
}

export interface PullSyncResult {
  updatedCount: number;
  mode: 'cloud' | 'demo';
  error?: string;
}

export interface CatalogPushResult {
  pushedCount: number;
  mode: 'cloud' | 'demo';
  error?: string;
}

interface SupabaseUnitRow {
  id: string;
  product_id?: string;
  unit_name: string;
  conversion_rate: number;
  price: number;
  barcode: string | null;
  is_primary: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface SupabaseProductRow {
  id: string;
  name: string;
  category: Category;
  base_unit: string;
  stock_in_base_unit: number;
  cost_price: number | null;
  supplier: string | null;
  min_stock: number;
  is_active: boolean;
  notes: string | null;
  image_url: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  version: number;
  product_units?: SupabaseUnitRow[];
}

function backoffDelay(attempts: number): number {
  return Math.min(5 * 60 * 1000, 30 * 1000 * Math.pow(2, Math.max(0, attempts - 1)));
}

async function getServerNow(): Promise<string> {
  if (!supabaseUrl) return new Date().toISOString();
  try {
    const response = await fetch(supabaseUrl, {
      method: 'HEAD',
      headers: supabaseAnonKey ? { apikey: supabaseAnonKey } : undefined,
    });
    const serverDate = response.headers.get('Date');
    if (serverDate && !Number.isNaN(new Date(serverDate).getTime())) {
      return new Date(serverDate).toISOString();
    }
  } catch {
    // Fall back to local clock when HEAD is blocked by CORS/network.
  }
  return new Date().toISOString();
}

/**
 * Service untuk sinkronisasi data antara IndexedDB (local) dan Supabase (cloud).
 * Jika kredensial Supabase tidak dikonfigurasi, berjalan aman dalam Mode Demo Lokal.
 */
export const syncService = {
  isCloudEnabled(): boolean {
    return isSupabaseConfigured;
  },

  async pushPendingTransactions(force = false): Promise<PushSyncResult> {
    const pending = await localDb.transactions
      .where('status')
      .equals('UNSYNCED')
      .toArray();

    if (pending.length === 0) {
      return {
        syncedCount: 0,
        mode: supabase ? 'cloud' : 'demo',
      };
    }

    // Mode Demo Lokal fallback when VITE_SUPABASE_* env vars are absent
    if (!supabase) {
      const ids = pending.map((t) => t.id);
      await localDb.transactions
        .where('id')
        .anyOf(ids)
        .modify({ status: 'SYNCED', last_sync_error: undefined });
      return {
        syncedCount: ids.length,
        mode: 'demo',
      };
    }

    let syncedCount = 0;
    let firstError: string | undefined;
    const nowMs = Date.now();

    for (const trx of pending) {
      const attempts = trx.sync_attempts || 0;
      const lastAttempt = trx.last_attempt_at
        ? new Date(trx.last_attempt_at).getTime()
        : 0;

      if (
        !force &&
        attempts > 0 &&
        Number.isFinite(lastAttempt) &&
        nowMs - lastAttempt < backoffDelay(attempts)
      ) {
        continue;
      }

      await localDb.transactions.update(trx.id, {
        sync_attempts: attempts + 1,
        last_attempt_at: new Date().toISOString(),
      });

      const payload = {
        idempotency_key: trx.idempotency_key,
        receipt_number: trx.receipt_number,
        created_at: trx.created_at,
        cashier: trx.cashier,
        payment_method: trx.payment_method,
        subtotal: trx.subtotal,
        discount: trx.discount,
        total: trx.total,
        cash_received: trx.cash_received,
        change: trx.change,
        items: trx.items.map((item) => ({
          product_id: item.product_id,
          unit_id: item.unit_id,
          qty: item.qty,
          conversion_rate: item.conversion_rate,
          price: item.price,
          line_total: item.line_total,
        })),
      };

      const { data, error } = await supabase.rpc('process_offline_transaction', { payload });

      if (error) {
        if (!firstError) firstError = error.message;
        await localDb.transactions.update(trx.id, { 
          last_sync_error: error.message,
          sync_attempts: attempts + 1
        });
        continue;
      }

      if (data?.success === true) {
        await localDb.transactions.update(trx.id, {
          status: 'SYNCED',
          last_sync_error: undefined,
          sync_attempts: 0,
          sync_status: 'synced'
        });
        syncedCount += 1;
      } else {
        await localDb.transactions.update(trx.id, { 
          last_sync_error: data?.error || 'Unknown error',
          sync_attempts: attempts + 1
        });
      }
    }

    return {
      syncedCount,
      mode: 'cloud',
      error: firstError,
    };
  },

  async pushCatalogDelta(): Promise<CatalogPushResult> {
    if (!supabase) {
      return { pushedCount: 0, mode: 'demo' };
    }

    const dirtyProducts = await localDb.products
      .filter((row) => row.is_dirty === true && row.is_demo !== true)
      .toArray();

    if (dirtyProducts.length === 0) {
      return { pushedCount: 0, mode: 'cloud' };
    }

    let pushedCount = 0;
    let firstError: string | undefined;

    for (const product of dirtyProducts) {
      // Skip demo products entirely
      if (product.is_demo === true) {
        continue;
      }

      const units = await localDb.catalog
        .where('product_id')
        .equals(product.id)
        .toArray();
      const cleanUnits = units.filter((unit) => unit.is_demo !== true);

      const productPayload = {
        id: product.id,
        name: product.name,
        category: product.category,
        base_unit: product.base_unit,
        stock_in_base_unit: product.stock_in_base_unit,
        updated_at: product.updated_at,
      };

      const unitPayload = cleanUnits.map((unit) => ({
        id: unit.unit_id,
        product_id: product.id,
        unit_name: unit.unit_name,
        conversion_rate: unit.conversion_rate,
        price: unit.price,
        barcode: unit.barcode,
      }));

      const productUpsert = await supabase.from('products').upsert(productPayload);
      if (productUpsert.error) {
        if (!firstError) firstError = productUpsert.error.message;
        continue;
      }

      if (unitPayload.length > 0) {
        const unitUpsert = await supabase.from('product_units').upsert(unitPayload);
        if (unitUpsert.error) {
          if (!firstError) firstError = unitUpsert.error.message;
          continue;
        }
      }

      await localDb.transaction(
        'rw',
        [localDb.products, localDb.catalog],
        async () => {
          await localDb.products.update(product.id, { is_dirty: false });
          const unitIds = cleanUnits.map((u) => u.unit_id);
          if (unitIds.length > 0) {
            await localDb.catalog
              .where('unit_id')
              .anyOf(unitIds)
              .modify({ is_dirty: false });
          }
        }
      );
      pushedCount += 1;
    }

    return {
      pushedCount,
      mode: 'cloud',
      error: firstError,
    };
  },

  async pullCatalogDelta(): Promise<PullSyncResult> {
    if (!supabase) {
      return { updatedCount: 0, mode: 'demo' };
    }

    const meta = await localDb.syncMeta.get('last_sync');
    const lastSync = meta?.value || '1970-01-01T00:00:00.000Z';

    const { data, error } = await supabase
      .from('products')
      .select(`
        id, name, category, base_unit, stock_in_base_unit, 
        cost_price, supplier, min_stock, is_active, notes, image_url,
        created_by, created_at, updated_at, version,
        product_units (
          id, unit_name, conversion_rate, price, barcode,
          is_primary, is_active, created_at, updated_at
        )
      `)
      .gt('updated_at', lastSync)
      .eq('is_active', true);

    if (error) {
      return {
        updatedCount: 0,
        mode: 'cloud',
        error: error.message,
      };
    }

    const rows = (data || []) as SupabaseProductRow[];
    if (rows.length === 0) {
      return { updatedCount: 0, mode: 'cloud' };
    }

    const syncedAt = await getServerNow();

    await localDb.transaction(
      'rw',
      [localDb.products, localDb.catalog, localDb.syncMeta],
      async () => {
        for (const remote of rows) {
          const localProduct = await localDb.products.get(remote.id);
          const keepLocal = Boolean(
            localProduct?.is_dirty && localProduct.is_demo !== true
          );

          if (!keepLocal) {
            const productRecord: ProductRecord = {
              id: remote.id,
              name: remote.name,
              category: remote.category,
              base_unit: remote.base_unit,
              stock_in_base_unit: remote.stock_in_base_unit,
              updated_at: remote.updated_at,
              is_demo: false,
              is_dirty: false,
            };
            await localDb.products.put(productRecord);
          }

          const remoteUnits = remote.product_units || [];
          const remoteIds = new Set(remoteUnits.map((u) => u.id));
          const localUnits = await localDb.catalog
            .where('product_id')
            .equals(remote.id)
            .toArray();

          // Hapus unit lokal yang sudah tidak ada di cloud, kecuali masih menunggu push.
          for (const localUnit of localUnits) {
            if (!remoteIds.has(localUnit.unit_id) && !localUnit.is_dirty) {
              await localDb.catalog.delete(localUnit.unit_id);
            }
          }

          const mergedUnits: CatalogUnitRecord[] = remoteUnits.map((unit) => {
            const localUnit = localUnits.find((u) => u.unit_id === unit.id);
            const localIsNewer =
              localUnit?.is_dirty === true &&
              new Date(localUnit.updated_at) > new Date(unit.updated_at);

            if (localIsNewer && localUnit) return localUnit;

            return {
              unit_id: unit.id,
              product_id: remote.id,
              product_name: remote.name,
              category: remote.category,
              unit_name: unit.unit_name,
              conversion_rate: unit.conversion_rate,
              price: unit.price,
              barcode: unit.barcode || '',
              base_unit: remote.base_unit,
              stock_in_base_unit: remote.stock_in_base_unit,
              is_primary: unit.is_primary || false,
              updated_at: unit.updated_at,
              is_demo: false,
              is_dirty: false,
            };
          });

          if (mergedUnits.length > 0) {
            await localDb.catalog.bulkPut(mergedUnits);
          }
        }
        await localDb.syncMeta.put({ key: 'last_sync', value: syncedAt });
      }
    );

    return {
      updatedCount: rows.length,
      mode: 'cloud',
    };
  },
};
