export type Category =
  | 'Sembako'
  | 'Minuman'
  | 'Makanan Ringan'
  | 'Rokok'
  | 'Kebutuhan Rumah';

export type NavTab = 'dashboard' | 'kasir' | 'master' | 'riwayat';

export type PaymentMethod = 'tunai' | 'qris';

export type SyncStatus = 'UNSYNCED' | 'SYNCED';

export type CashierRole = 'admin' | 'kasir';

export interface CashierRecord {
  id: string;
  name: string;
  pin_hash: string;
  role: CashierRole;
  must_change_pin?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductRecord {
  id: string;
  name: string;
  category: Category;
  base_unit: string;
  stock_in_base_unit: number;
  updated_at: string;
  is_demo?: boolean;
  is_dirty?: boolean;
  is_deleted?: boolean;
}

export interface CatalogUnitRecord {
  unit_id: string;
  product_id: string;
  product_name: string;
  category: Category;
  unit_name: string;
  conversion_rate: number;
  price: number;
  barcode: string;
  base_unit: string;
  stock_in_base_unit: number;
  is_primary: boolean;
  updated_at: string;
  is_demo?: boolean;
  is_dirty?: boolean;
  is_deleted?: boolean;
}

export interface ProductUnitInput {
  unit_id?: string;
  unit_name: string;
  conversion_rate: number;
  price: number;
  barcode: string;
}

export interface CartItem {
  product_id: string;
  unit_id: string;
  qty: number;
}

export interface HeldCartRecord {
  id: string;
  created_at: string;
  label: string;
  items: CartItem[];
  discount: number;
}

export interface TransactionItem {
  product_id: string;
  unit_id: string;
  name: string;
  unit_name: string;
  conversion_rate: number;
  price: number;
  qty: number;
  line_total: number;
}

export interface TransactionRecord {
  id: string;
  idempotency_key: string;
  receipt_number: string;
  created_at: string;
  cashier: string;
  items: TransactionItem[];
  subtotal: number;
  discount: number;
  total: number;
  payment_method: PaymentMethod;
  cash_received: number;
  change: number;
  status: SyncStatus;
  is_demo?: boolean;
  sync_attempts?: number;
  last_attempt_at?: string;
  last_sync_error?: string;
}

export interface SyncMetaRecord {
  key: string;
  value: string;
}
