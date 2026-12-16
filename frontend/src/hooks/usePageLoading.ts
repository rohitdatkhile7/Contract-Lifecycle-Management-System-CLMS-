import { useCallback, useRef, useState } from 'react';

export interface PageLoadingState {
  /** True only before first successful dataset load (renders initial skeleton) */
  initialLoading: boolean;
  /** True during subsequent filter/pagination/manual refreshes when data is already visible */
  isRefreshing: boolean;
  /** Any active error message from the last failed attempt */
  error: string;
}

/**
 * Coordinates initial skeleton display vs non-blocking background refresh state
 * so tables and dashboards preserve visible data while filtering or refreshing.
 */
export function usePageLoading(initial = true) {
  const hasLoadedRef = useRef(false);
  const [initialLoading, setInitialLoading] = useState(initial);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');

  const runLoad = useCallback(async <T>(fn: () => Promise<T>, onErrorMsg?: (err: any) => string): Promise<T | undefined> => {
    setError('');
    if (hasLoadedRef.current) {
      setIsRefreshing(true);
    } else {
      setInitialLoading(true);
    }
    try {
      const result = await fn();
      hasLoadedRef.current = true;
      return result;
    } catch (err: any) {
      const message = onErrorMsg ? onErrorMsg(err) : err?.message || 'Request failed';
      setError(message);
      return undefined;
    } finally {
      setInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const markLoaded = useCallback(() => {
    hasLoadedRef.current = true;
    setInitialLoading(false);
    setIsRefreshing(false);
  }, []);

  const reset = useCallback(() => {
    hasLoadedRef.current = false;
    setInitialLoading(true);
    setIsRefreshing(false);
    setError('');
  }, []);

  return {
    initialLoading,
    isRefreshing,
    error,
    setError,
    runLoad,
    markLoaded,
    reset,
    hasLoaded: hasLoadedRef.current,
  };
}
