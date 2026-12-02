import { useCallback, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { syncService } from '../services/syncService';

export interface SyncOutcome {
  syncedCount: number;
  pushedCount: number;
  updatedCount: number;
  mode: 'cloud' | 'demo';
  error?: string;
}

const POLL_INTERVAL_MS = 30_000;

export function useNetworkSync(onSyncComplete?: (outcome: SyncOutcome) => void) {
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSimulatedOffline, setIsSimulatedOffline] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const isEffectivelyOnline = isBrowserOnline && !isSimulatedOffline;
  const callbackRef = useRef(onSyncComplete);
  const runSyncRef = useRef<() => Promise<SyncOutcome | null>>(async () => null);

  useEffect(() => {
    callbackRef.current = onSyncComplete;
  }, [onSyncComplete]);

  const runSync = useCallback(
    async (force = false, ignoreOffline = false): Promise<SyncOutcome | null> => {
      if (!ignoreOffline && !isEffectivelyOnline) return null;
      if (isSyncing) return null;

      setIsSyncing(true);
      try {
        // Push catalog first so product/unit FKs exist before transaction RPC.
        const catalogRes = await syncService.pushCatalogDelta();
        const pushRes = await syncService.pushPendingTransactions(force);
        const pullRes = await syncService.pullCatalogDelta(force);
        const outcome: SyncOutcome = {
          syncedCount: pushRes.syncedCount,
          pushedCount: catalogRes.pushedCount,
          updatedCount: pullRes.updatedCount,
          mode: pushRes.mode,
          error: pushRes.error || catalogRes.error || pullRes.error,
        };
        callbackRef.current?.(outcome);
        return outcome;
      } catch (error) {
        const outcome: SyncOutcome = {
          syncedCount: 0,
          pushedCount: 0,
          updatedCount: 0,
          mode: syncService.isCloudEnabled() ? 'cloud' : 'demo',
          error: error instanceof Error ? error.message : 'Sinkronisasi gagal.',
        };
        callbackRef.current?.(outcome);
        return outcome;
      } finally {
        setIsSyncing(false);
      }
    },
    [isEffectivelyOnline, isSyncing]
  );

  useEffect(() => {
    runSyncRef.current = () => runSync(false);
  }, [runSync]);

  useEffect(() => {
    const handleOnline = () => setIsBrowserOnline(true);
    const handleOffline = () => setIsBrowserOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync saat koneksi kembali.
  useEffect(() => {
    if (isEffectivelyOnline) {
      void runSyncRef.current();
    }
  }, [isEffectivelyOnline]);

  // Polling ringan agar antrean gagal retry tanpa perlu klik manual.
  useEffect(() => {
    if (!isEffectivelyOnline) return;
    const timer = window.setInterval(() => {
      void runSyncRef.current();
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isEffectivelyOnline]);

  const toggleSimulatedOffline = useCallback(() => {
    setIsSimulatedOffline((prev) => !prev);
  }, []);

  const triggerManualSync = useCallback(async (): Promise<SyncOutcome> => {
    if (!isBrowserOnline) {
      return {
        syncedCount: 0,
        pushedCount: 0,
        updatedCount: 0,
        mode: isSupabaseConfigured ? 'cloud' : 'demo',
        error: 'Perangkat sedang offline. Sambungkan internet untuk sinkronisasi.',
      };
    }
    if (isSimulatedOffline) {
      setIsSimulatedOffline(false);
      return (await runSync(true, true)) || {
        syncedCount: 0,
        pushedCount: 0,
        updatedCount: 0,
        mode: isSupabaseConfigured ? 'cloud' : 'demo',
        error: 'Sinkronisasi tidak dapat dimulai.',
      };
    }
    return (
      (await runSync(true)) || {
        syncedCount: 0,
        pushedCount: 0,
        updatedCount: 0,
        mode: isSupabaseConfigured ? 'cloud' : 'demo',
      }
    );
  }, [isBrowserOnline, isSimulatedOffline, runSync]);

  const scheduleBackgroundSync = useCallback(() => {
    if (!isEffectivelyOnline) return;

    // Background Sync API bila browser mendukungnya.
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.ready
        .then((registration) => {
          const syncRegistration = registration as ServiceWorkerRegistration & {
            sync?: { register: (tag: string) => Promise<void> };
          };
          return syncRegistration.sync?.register('kasirgo-sync');
        })
        .catch(() => {
          // Fallback ke timeout di bawah.
        });
    }

    window.setTimeout(() => {
      void runSyncRef.current();
    }, 150);
  }, [isEffectivelyOnline]);

  return {
    isBrowserOnline,
    isSimulatedOffline,
    isEffectivelyOnline,
    isSyncing,
    isCloudConfigured: isSupabaseConfigured,
    toggleSimulatedOffline,
    triggerManualSync,
    scheduleBackgroundSync,
  };
}
