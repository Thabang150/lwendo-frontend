const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function buildUrl(path, params) {
  const url = new URL(`${API_BASE_URL}${path}`);
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
}

async function send(path, { method = 'GET', params, body, signal, headers } = {}) {
  let response;
  try {
    response = await fetch(buildUrl(path, params), {
      method,
      signal,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(
      'Unable to reach the procurement service. Check the API URL and backend availability.',
    );
  }

  const text = await response.text();
  let result = null;
  if (text) {
    try {
      result = JSON.parse(text);
    } catch {
      if (response.ok) {
        throw new ApiError(
          'The backend returned a non-JSON response. This API endpoint may not be deployed yet.',
          response.status,
        );
      }
    }
  }

  if (!response.ok) {
    throw new ApiError(
      result?.message || `The request failed (${response.status}). Please try again.`,
      response.status,
    );
  }

  if (result?.success === false) {
    throw new ApiError(result.message || 'The request could not be completed.', response.status);
  }

  if (result === null && response.status !== 204) {
    throw new ApiError('The backend returned an empty response.');
  }

  return result;
}

export async function apiRequest(path, options = {}) {
  const result = await send(path, options);
  return result?.data ?? result;
}

export async function apiRequestWithMetadata(path, options = {}) {
  const result = await send(path, options);
  return {
    data: result?.data ?? result,
    pagination: result?.pagination ?? null,
    message: result?.message ?? '',
  };
}

export const api = {
  get: (path, params) => apiRequest(path, { params }),
  getWithMetadata: (path, params) => apiRequestWithMetadata(path, { params }),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  put: (path, body) => apiRequest(path, { method: 'PUT', body }),
  patch: (path, body) => apiRequest(path, { method: 'PATCH', body }),
  delete: (path) => apiRequest(path, { method: 'DELETE' }),
};
