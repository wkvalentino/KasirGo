import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { syncService } from '../services/syncService';

export interface SyncOutcome {
  syncedCount: number;
  updatedCount: number;
  mode: 'cloud' | 'demo';
  error?: string;
}

export function useNetworkSync(onSyncComplete?: (outcome: SyncOutcome) => void) {
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSimulatedOffline, setIsSimulatedOffline] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const isEffectivelyOnline = isBrowserOnline && !isSimulatedOffline;

  const runSync = useCallback(async (): Promise<SyncOutcome | null> => {
    if (!isEffectivelyOnline) return null;
    setIsSyncing(true);
    try {
      const pushRes = await syncService.pushPendingTransactions();
      const pullRes = await syncService.pullCatalogDelta();
      const outcome: SyncOutcome = {
        syncedCount: pushRes.syncedCount,
        updatedCount: pullRes.updatedCount,
        mode: pushRes.mode,
        error: pushRes.error || pullRes.error,
      };
      onSyncComplete?.(outcome);
      return outcome;
    } finally {
      setIsSyncing(false);
    }
  }, [isEffectivelyOnline, onSyncComplete]);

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

  // Automatically push pending transactions and pull delta when connectivity is restored
  useEffect(() => {
    if (isEffectivelyOnline) {
      void runSync();
    }
  }, [isEffectivelyOnline, runSync]);

  const toggleSimulatedOffline = useCallback(() => {
    setIsSimulatedOffline((prev) => !prev);
  }, []);

  const triggerManualSync = useCallback(async () => {
    if (!isBrowserOnline) {
      return {
        syncedCount: 0,
        updatedCount: 0,
        mode: isSupabaseConfigured ? ('cloud' as const) : ('demo' as const),
        error: 'Perangkat sedang offline. Sambungkan internet untuk sinkronisasi.',
      };
    }
    if (isSimulatedOffline) {
      setIsSimulatedOffline(false);
      setIsSyncing(true);
      try {
        const pushRes = await syncService.pushPendingTransactions();
        const pullRes = await syncService.pullCatalogDelta();
        const outcome: SyncOutcome = {
          syncedCount: pushRes.syncedCount,
          updatedCount: pullRes.updatedCount,
          mode: pushRes.mode,
          error: pushRes.error || pullRes.error,
        };
        onSyncComplete?.(outcome);
        return outcome;
      } finally {
        setIsSyncing(false);
      }
    }
    return runSync();
  }, [isBrowserOnline, isSimulatedOffline, onSyncComplete, runSync]);

  const scheduleBackgroundSync = useCallback(() => {
    if (!isEffectivelyOnline) return;
    // Asynchronous non-blocking background sync after local IndexedDB write completes
    window.setTimeout(() => {
      void syncService.pushPendingTransactions().then((res) => {
        if (res.syncedCount > 0 || res.error) {
          onSyncComplete?.({
            syncedCount: res.syncedCount,
            updatedCount: 0,
            mode: res.mode,
            error: res.error,
          });
        }
      });
    }, 150);
  }, [isEffectivelyOnline, onSyncComplete]);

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
