import { useCallback, useEffect, useState } from 'react';

export function useResource(loader, params = {}) {
  const paramsKey = JSON.stringify(params);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const loaded = await loader(JSON.parse(paramsKey));
      setData(loaded);
      return loaded;
    } catch (requestError) {
      setError(requestError.message || 'Unable to load this data.');
      return undefined;
    } finally {
      setLoading(false);
    }
  }, [loader, paramsKey]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { data, loading, error, refresh };
}

export function useDebouncedValue(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
