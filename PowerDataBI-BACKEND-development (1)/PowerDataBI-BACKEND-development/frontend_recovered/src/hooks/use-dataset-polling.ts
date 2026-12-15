import { useEffect, useState, useMemo } from 'react';
import { getDatasetStatus } from '../services/datasetService';

/**
 * Custom hook for polling dataset processing status.
 * Polls every 2 seconds until ingestion is completed.
 *
 * Uses a closure-scoped `cancelled` flag instead of `isMountedRef` to correctly
 * handle React 18/19 StrictMode (which double-invokes effects in development).
 */
export const useDatasetPolling = (businessId, datasetId, shouldPoll = false) => {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setStatus(null);
    setError(null);

    if (!shouldPoll || !businessId || !datasetId) {
      return;
    }

    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const checkStatus = async () => {
      try {
        const response = await getDatasetStatus(businessId, datasetId);

        if (cancelled) return;

        if (response.success && response.data) {
          setStatus(response.data);
          setError(null);

          console.log('[useDatasetPolling] Status:', response.data.ingestion_status);

          if (response.data.ingestion_status === 'completed') {
            console.log('[useDatasetPolling] Dataset completed!');
            if (intervalId) {
              clearInterval(intervalId);
              intervalId = null;
            }
          }
        }
      } catch (err) {
        if (cancelled) return;
        console.error('[useDatasetPolling] Error:', err);
        setError(err.message || 'Failed to fetch dataset status');
      }
    };

    checkStatus();
    intervalId = setInterval(checkStatus, 2000);
    console.log('[useDatasetPolling] Started polling for dataset:', datasetId);

    return () => {
      cancelled = true;
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };
  }, [shouldPoll, businessId, datasetId]);

  return useMemo(() => ({
    status,
    isPolling: shouldPoll && status?.ingestion_status !== 'completed',
    error,
  }), [status, shouldPoll, error]);
};
