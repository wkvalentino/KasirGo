import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/supabase';

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const rawServiceKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string | undefined;

export const supabaseUrl = rawUrl?.trim() || '';
export const supabaseAnonKey = rawAnonKey?.trim() || '';
export const supabaseServiceKey = rawServiceKey?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Create Supabase client with TypeScript types
export const supabase = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      db: {
        schema: 'public',
      },
      global: {
        headers: {
          'x-application-name': 'KasirGO POS',
          'x-application-version': '1.0.0',
        },
      },
    })
  : null;

// Service role client (for server-side operations only)
export const supabaseAdmin = supabaseUrl && supabaseServiceKey
  ? createClient<Database>(supabaseUrl, supabaseServiceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

// Helper to check if Supabase is ready
export const isSupabaseReady = (): boolean => {
  return isSupabaseConfigured && supabase !== null;
};

// Helper to get Supabase instance safely
export const getSupabase = () => {
  if (!supabase) {
    throw new Error('Supabase client not configured. Check environment variables.');
  }
  return supabase;
};
