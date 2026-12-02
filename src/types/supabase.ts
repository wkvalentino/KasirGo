/**
 * TypeScript definitions for Supabase database tables
 * Generated for KasirGO POS schema
 */

import { Category } from './pos';

// =============================================
// Database Tables
// =============================================

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string | null;
          full_name: string | null;
          avatar_url: string | null;
          role: 'admin' | 'manager' | 'cashier';
          outlet_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: 'admin' | 'manager' | 'cashier';
          outlet_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: 'admin' | 'manager' | 'cashier';
          outlet_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      products: {
        Row: {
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
        };
        Insert: {
          id?: string;
          name: string;
          category: Category;
          base_unit?: string;
          stock_in_base_unit?: number;
          cost_price?: number | null;
          supplier?: string | null;
          min_stock?: number;
          is_active?: boolean;
          notes?: string | null;
          image_url?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          id?: string;
          name?: string;
          category?: Category;
          base_unit?: string;
          stock_in_base_unit?: number;
          cost_price?: number | null;
          supplier?: string | null;
          min_stock?: number;
          is_active?: boolean;
          notes?: string | null;
          image_url?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          version?: number;
        };
      };
      product_units: {
        Row: {
          id: string;
          product_id: string;
          unit_name: string;
          conversion_rate: number;
          price: number;
          barcode: string | null;
          is_primary: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          unit_name: string;
          conversion_rate?: number;
          price: number;
          barcode?: string | null;
          is_primary?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          unit_name?: string;
          conversion_rate?: number;
          price?: number;
          barcode?: string | null;
          is_primary?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      transactions: {
        Row: {
          id: string;
          idempotency_key: string;
          receipt_number: string;
          cashier_id: string | null;
          cashier_name: string;
          outlet_id: string | null;
          subtotal: number;
          discount: number;
          tax: number;
          total: number;
          payment_method: 'tunai' | 'qris' | 'debit' | 'kredit' | 'e-wallet';
          cash_received: number;
          change: number;
          status: 'pending' | 'completed' | 'cancelled' | 'refunded';
          payment_status: 'paid' | 'pending' | 'failed';
          device_id: string | null;
          sync_status: 'synced' | 'pending' | 'failed';
          sync_attempts: number;
          last_sync_error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          idempotency_key?: string;
          receipt_number?: string;
          cashier_id?: string | null;
          cashier_name: string;
          outlet_id?: string | null;
          subtotal: number;
          discount?: number;
          tax?: number;
          total: number;
          payment_method: 'tunai' | 'qris' | 'debit' | 'kredit' | 'e-wallet';
          cash_received?: number;
          change?: number;
          status?: 'pending' | 'completed' | 'cancelled' | 'refunded';
          payment_status?: 'paid' | 'pending' | 'failed';
          device_id?: string | null;
          sync_status?: 'synced' | 'pending' | 'failed';
          sync_attempts?: number;
          last_sync_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          idempotency_key?: string;
          receipt_number?: string;
          cashier_id?: string | null;
          cashier_name?: string;
          outlet_id?: string | null;
          subtotal?: number;
          discount?: number;
          tax?: number;
          total?: number;
          payment_method?: 'tunai' | 'qris' | 'debit' | 'kredit' | 'e-wallet';
          cash_received?: number;
          change?: number;
          status?: 'pending' | 'completed' | 'cancelled' | 'refunded';
          payment_status?: 'paid' | 'pending' | 'failed';
          device_id?: string | null;
          sync_status?: 'synced' | 'pending' | 'failed';
          sync_attempts?: number;
          last_sync_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      transaction_items: {
        Row: {
          id: string;
          transaction_id: string;
          product_id: string;
          unit_id: string;
          product_name: string;
          unit_name: string;
          conversion_rate: number;
          price: number;
          qty: number;
          line_total: number;
          category: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          transaction_id: string;
          product_id: string;
          unit_id: string;
          product_name: string;
          unit_name: string;
          conversion_rate: number;
          price: number;
          qty: number;
          line_total: number;
          category?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          transaction_id?: string;
          product_id?: string;
          unit_id?: string;
          product_name?: string;
          unit_name?: string;
          conversion_rate?: number;
          price?: number;
          qty?: number;
          line_total?: number;
          category?: string | null;
          created_at?: string;
        };
      };
      stock_movements: {
        Row: {
          id: string;
          product_id: string;
          unit_id: string | null;
          movement_type: 'purchase' | 'sale' | 'adjustment' | 'return' | 'damage';
          quantity: number;
          previous_stock: number;
          new_stock: number;
          reference_id: string | null;
          reference_type: string | null;
          notes: string | null;
          user_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          unit_id?: string | null;
          movement_type: 'purchase' | 'sale' | 'adjustment' | 'return' | 'damage';
          quantity: number;
          previous_stock: number;
          new_stock: number;
          reference_id?: string | null;
          reference_type?: string | null;
          notes?: string | null;
          user_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          unit_id?: string | null;
          movement_type?: 'purchase' | 'sale' | 'adjustment' | 'return' | 'damage';
          quantity?: number;
          previous_stock?: number;
          new_stock?: number;
          reference_id?: string | null;
          reference_type?: string | null;
          notes?: string | null;
          user_id?: string | null;
          created_at?: string;
        };
      };
      sync_metadata: {
        Row: {
          key: string;
          value: string;
          updated_at: string;
        };
        Insert: {
          key: string;
          value: string;
          updated_at?: string;
        };
        Update: {
          key?: string;
          value?: string;
          updated_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      process_offline_transaction: {
        Args: { payload: Json };
        Returns: Json;
      };
      generate_receipt_number: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      update_updated_at: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
    };
    Enums: {
      [_ in never]: never;
    };
  };
}

// =============================================
// Helper Types
// =============================================

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Tables<T extends keyof Database['public']['Tables']> = 
  Database['public']['Tables'][T]['Row'];

export type InsertDto<T extends keyof Database['public']['Tables']> = 
  Database['public']['Tables'][T]['Insert'];

export type UpdateDto<T extends keyof Database['public']['Tables']> = 
  Database['public']['Tables'][T]['Update'];

// =============================================
// Common Type Aliases
// =============================================

export type ProductRow = Tables<'products'>;
export type ProductUnitRow = Tables<'product_units'>;
export type TransactionRow = Tables<'transactions'>;
export type TransactionItemRow = Tables<'transaction_items'>;
export type StockMovementRow = Tables<'stock_movements'>;
export type ProfileRow = Tables<'profiles'>;
export type SyncMetadataRow = Tables<'sync_metadata'>;

// =============================================
// Query Result Types
// =============================================

export interface ProductWithUnits {
  product: ProductRow;
  units: ProductUnitRow[];
}

export interface TransactionWithItems {
  transaction: TransactionRow;
  items: TransactionItemRow[];
}

export interface DailySalesReport {
  date: string;
  total_transactions: number;
  total_sales: number;
  average_transaction: number;
  payment_methods: Record<string, number>;
}

// =============================================
// RPC Function Types
// =============================================

export interface ProcessOfflineTransactionPayload {
  idempotency_key?: string;
  receipt_number: string;
  cashier: string;
  items: Array<{
    product_id: string;
    unit_id: string;
    product_name: string;
    unit_name: string;
    conversion_rate: number;
    price: number;
    qty: number;
    line_total: number;
  }>;
  subtotal: number;
  discount: number;
  total: number;
  payment_method: 'tunai' | 'qris' | 'debit' | 'kredit' | 'e-wallet';
  cash_received: number;
  change: number;
  device_id?: string;
  created_at?: string;
}

export interface ProcessOfflineTransactionResult {
  success: boolean;
  transaction_id?: string;
  message?: string;
  error?: string;
}

// =============================================
// Supabase Client Helper Types
// =============================================

export type SupabaseClient = import('@supabase/supabase-js').SupabaseClient<Database>;

export type QueryResult<T> = {
  data: T | null;
  error: Error | null;
  count?: number;
  status: number;
  statusText: string;
};