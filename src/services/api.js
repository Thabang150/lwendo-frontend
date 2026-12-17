const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');

let csrfToken = null;

export function setCsrfToken(token) {
  csrfToken = token || null;
}

export class ApiError extends Error {
  constructor(
    message,
    status,
    data,
    responseBodyReceived = Boolean(data),
    causeName,
    diagnostics,
    headers,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.responseBodyReceived = responseBodyReceived;
    this.causeName = causeName;
    this.diagnostics = diagnostics;
    this.headers = headers;
  }
}

function logApiRequest(method, path, url, phase, fields = {}) {
  const logger = console.info;
  logger(`[RFQ_API] ${JSON.stringify({
    event: phase,
    method,
    path,
    url,
    ...fields,
  })}`);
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
  const methodName = (method || 'GET').toUpperCase();
  const url = buildUrl(path, params);
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  logApiRequest(methodName, path, url, 'REQUEST_STARTED');
  let response;
  try {
    response = await fetch(url, {
      method: methodName,
      signal,
      credentials: 'include',
      headers: {
        ...(body !== undefined && !isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...(!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) && csrfToken
          ? { 'x-csrf-token': csrfToken }
          : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: isFormData ? body : JSON.stringify(body) } : {}),
    });
  } catch (error) {
    logApiRequest(methodName, path, url, 'NETWORK_FAILURE', {
      errorName: error.name,
    });
    if (error.name === 'AbortError') throw error;
    throw new ApiError(
      'Unable to reach the procurement service. Check the API URL and backend availability.',
      undefined,
      undefined,
      false,
      error.name,
    );
  }

  const text = await response.text();
  const responseHeaders = {
    correlationId: response.headers.get('x-lwendo-rfq-correlation-id'),
    stage: response.headers.get('x-lwendo-rfq-stage'),
  };
  logApiRequest(methodName, path, url, 'RESPONSE_RECEIVED', {
    httpStatus: response.status,
    ok: response.ok,
    responseBodyBytes: text.length,
    correlationId: responseHeaders.correlationId,
    stage: responseHeaders.stage,
  });
  let result = null;
  if (text) {
    try {
      result = JSON.parse(text);
    } catch {
      if (response.ok) {
        throw new ApiError(
          'The backend returned a non-JSON response. This API endpoint may not be deployed yet.',
          response.status,
          undefined,
          Boolean(text),
        );
      }
    }
  }

  if (!response.ok) {
    logApiRequest(methodName, path, url, 'HTTP_ERROR_RETURNED', {
      httpStatus: response.status,
      backendMessage: result?.message,
      backendStage: result?.diagnostics?.stage,
      missingIndexes: result?.diagnostics?.missingIndexes,
      configuration: result?.diagnostics?.configuration,
    });
    throw new ApiError(
      result?.message || `The request failed (${response.status}). Please try again.`,
      response.status,
      result?.data,
      Boolean(text),
      undefined,
      result?.diagnostics,
      responseHeaders,
    );
  }

  if (result?.success === false) {
    throw new ApiError(
      result.message || 'The request could not be completed.',
      response.status,
      result?.data,
      Boolean(text),
      undefined,
      result?.diagnostics,
      responseHeaders,
    );
  }

  if (result === null && response.status !== 204) {
    throw new ApiError(
      'The backend returned an empty response.',
      response.status,
      undefined,
      Boolean(text),
    );
  }

  return {
    result,
    status: response.status,
    responseBodyReceived: Boolean(text),
  };
}

export async function apiRequest(path, options = {}) {
  const { result } = await send(path, options);
  return result?.data ?? result;
}

export async function apiRequestWithMetadata(path, options = {}) {
  const { result, status, responseBodyReceived } = await send(path, options);
  return {
    data: result?.data ?? result,
    pagination: result?.pagination ?? null,
    message: result?.message ?? '',
    status,
    responseBodyReceived,
  };
}

export async function apiDownload(path, options = {}) {
  let response;
  try {
    response = await fetch(buildUrl(path, options.params), {
      method: options.method || 'GET',
      signal: options.signal,
      credentials: 'include',
      headers: {
        ...(!['GET', 'HEAD', 'OPTIONS'].includes((options.method || 'GET').toUpperCase()) && csrfToken
          ? { 'x-csrf-token': csrfToken }
          : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(
      'Unable to reach the procurement service. Check the API URL and backend availability.',
    );
  }

  if (!response.ok) {
    const text = await response.text();
    let result = null;
    try {
      result = text ? JSON.parse(text) : null;
    } catch {}
    throw new ApiError(
      result?.message || `The download failed (${response.status}).`,
      response.status,
    );
  }

  return {
    blob: await response.blob(),
    filename: response.headers
      .get('content-disposition')
      ?.match(/filename="?([^";]+)"?/i)?.[1] || 'download',
  };
}

export const api = {
  get: (path, params) => apiRequest(path, { params }),
  getWithMetadata: (path, params) => apiRequestWithMetadata(path, { params }),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  postForm: (path, body) => apiRequest(path, { method: 'POST', body }),
  put: (path, body) => apiRequest(path, { method: 'PUT', body }),
  patch: (path, body) => apiRequest(path, { method: 'PATCH', body }),
  delete: (path, body) => apiRequest(path, { method: 'DELETE', body }),
};
