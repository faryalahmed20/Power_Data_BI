import { useEffect, useState, useRef, useMemo } from 'react';
import { getVisualizationStatus } from '../services/dashboardService';

/**
 * Custom hook for polling graph generation status.
 * Polls every 2 seconds until the graph is completed or failed.
 *
 * Uses a closure-scoped `cancelled` flag instead of `isMountedRef` to correctly
 * handle React 18/19 StrictMode (which double-invokes effects in development).
 *
 * onComplete is called directly from the interval — not via a useEffect dep array —
 * so it fires reliably regardless of React batching behaviour.
 */
export const useGraphPolling = (
  businessId,
  dashboardId,
  graphId,
  shouldPoll = false,
  onComplete?: (data: any) => void
) => {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);

  // Always keep a ref to the latest onComplete so the interval closure never goes stale.
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  useEffect(() => {
    // Reset status when polling params change
    setStatus(null);
    setError(null);

    if (!shouldPoll || !businessId || !dashboardId || !graphId) {
      return;
    }

    // Each effect invocation gets its own `cancelled` flag.
    // This correctly survives StrictMode's cleanup → re-run cycle because
    // each invocation creates a fresh variable (unlike a shared ref).
    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const checkStatus = async () => {
      try {
        const response = await getVisualizationStatus(businessId, dashboardId, graphId);

        if (cancelled) return;

        if (response.success && response.data) {
          setStatus(response.data);
          setError(null);

          console.log('[useGraphPolling] Status:', response.data.status, '| Graph:', graphId);

          if (response.data.status === 'completed' || response.data.status === 'failed') {
            console.log('[useGraphPolling] Terminal status reached:', response.data.status);
            if (intervalId) {
              clearInterval(intervalId);
              intervalId = null;
            }
            // Call directly — no useEffect dep chain needed.
            onCompleteRef.current?.(response.data);
          }
        }
      } catch (err) {
        if (cancelled) return;
        console.error('[useGraphPolling] Error:', err);
        setError(err.message || 'Failed to fetch graph status');
      }
    };

    checkStatus();
    intervalId = setInterval(checkStatus, 2000);
    console.log('[useGraphPolling] Started polling for graph:', graphId);

    return () => {
      cancelled = true;
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };
  }, [shouldPoll, businessId, dashboardId, graphId]);

  return useMemo(() => ({
    status,
    isPolling: shouldPoll && status?.status !== 'completed' && status?.status !== 'failed',
    error,
  }), [status, shouldPoll, error]);
};
