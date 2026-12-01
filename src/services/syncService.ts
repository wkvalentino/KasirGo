import { localDb } from '../db/localDb';
import { CatalogUnitRecord, Category, ProductRecord } from '../types/pos';
import { isSupabaseConfigured, supabase } from './supabaseClient';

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

interface SupabaseUnitRow {
  id: string;
  unit_name: string;
  conversion_rate: number;
  price: number;
  barcode: string;
}

interface SupabaseProductRow {
  id: string;
  name: string;
  category: Category;
  base_unit: string;
  stock_in_base_unit: number;
  updated_at: string;
  product_units?: SupabaseUnitRow[];
}

/**
 * Satu-satunya file yang boleh memanggil API/RPC Supabase.
 * Jika kredensial Supabase tidak dikonfigurasi, berjalan aman dalam Mode Demo Lokal.
 */
export const syncService = {
  isCloudEnabled(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  async pushPendingTransactions(): Promise<PushSyncResult> {
    const pending = await localDb.transactions
      .where('status')
      .equals('UNSYNCED')
      .toArray();

    if (pending.length === 0) {
      return {
        syncedCount: 0,
        mode: this.isCloudEnabled() ? 'cloud' : 'demo',
      };
    }

    // Mode Demo Lokal fallback when VITE_SUPABASE_* env vars are absent
    if (!supabase) {
      const ids = pending.map((t) => t.id);
      await localDb.transactions
        .where('id')
        .anyOf(ids)
        .modify({ status: 'SYNCED' });

      return {
        syncedCount: ids.length,
        mode: 'demo',
      };
    }

    let syncedCount = 0;
    for (const trx of pending) {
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

      const { error } = await supabase.rpc('process_offline_transaction', {
        payload,
      });

      if (error) {
        return {
          syncedCount,
          mode: 'cloud',
          error: error.message,
        };
      }

      await localDb.transactions.update(trx.id, { status: 'SYNCED' });
      syncedCount += 1;
    }

    return {
      syncedCount,
      mode: 'cloud',
    };
  },

  async pullCatalogDelta(): Promise<PullSyncResult> {
    if (!supabase) {
      return {
        updatedCount: 0,
        mode: 'demo',
      };
    }

    const meta = await localDb.syncMeta.get('last_sync');
    const lastSync = meta?.value || '1970-01-01T00:00:00.000Z';

    const { data, error } = await supabase
      .from('products')
      .select(
        'id, name, category, base_unit, stock_in_base_unit, updated_at, product_units(id, unit_name, conversion_rate, price, barcode)'
      )
      .gt('updated_at', lastSync);

    if (error) {
      return {
        updatedCount: 0,
        mode: 'cloud',
        error: error.message,
      };
    }

    const rows = (data || []) as SupabaseProductRow[];
    if (rows.length === 0) {
      return {
        updatedCount: 0,
        mode: 'cloud',
      };
    }

    const now = new Date().toISOString();
    await localDb.transaction(
      'rw',
      [localDb.products, localDb.catalog, localDb.syncMeta],
      async () => {
        for (const p of rows) {
          const prodRecord: ProductRecord = {
            id: p.id,
            name: p.name,
            category: p.category,
            base_unit: p.base_unit,
            stock_in_base_unit: p.stock_in_base_unit,
            updated_at: p.updated_at,
          };
          await localDb.products.put(prodRecord);
          await localDb.catalog.where('product_id').equals(p.id).delete();

          const units = p.product_units || [];
          const catalogRecords: CatalogUnitRecord[] = units.map((u, idx) => ({
            unit_id: u.id,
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
            updated_at: p.updated_at,
          }));

          if (catalogRecords.length > 0) {
            await localDb.catalog.bulkPut(catalogRecords);
          }
        }
        await localDb.syncMeta.put({ key: 'last_sync', value: now });
      }
    );

    return {
      updatedCount: rows.length,
      mode: 'cloud',
    };
  },
};
