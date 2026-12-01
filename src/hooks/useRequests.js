import { useCallback, useEffect, useState } from 'react';
import { requestService } from '../services/requestService.js';

export function useRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await requestService.list();
      if (!Array.isArray(data)) {
        throw new Error('The service returned an unexpected requests response.');
      }
      setRequests(data);
    } catch (requestError) {
      setError(requestError.message || 'Unable to load procurement requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { requests, loading, error, refresh };
}

export function useRequest(id) {
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRequest(await requestService.get(id));
    } catch (requestError) {
      setError(requestError.message || 'Unable to load this procurement request.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { request, loading, error, refresh };
}
