import { api, apiRequestWithMetadata } from './api.js';

const path = '/rfqs';
const idPath = (id) => `${path}/${encodeURIComponent(id)}`;

function logRfqUi(event, fields = {}, level = 'info') {
  const logger = console[level] || console.info;
  logger(`[RFQ_UI] ${JSON.stringify({ event, ...fields })}`);
}

function getErrorDetails(error) {
  return {
    errorName: error?.causeName || error?.name || 'Error',
    failureType: error?.name === 'AbortError'
      ? 'aborted'
      : Number.isInteger(error?.status)
        ? 'http'
        : 'network_or_client',
    httpStatus: Number.isInteger(error?.status) ? error.status : null,
    errorMessage: String(error?.message || 'RFQ request failed').slice(0, 240),
    responseBodyReceived: Boolean(error?.responseBodyReceived),
  };
}

export async function generateRfqs(procurementRequestId, responseDeadline) {
  const body = {
    procurementRequestId,
    ...(responseDeadline ? { responseDeadline } : {}),
  };
  logRfqUi('GENERATION_REQUEST_STARTED', { procurementRequestId });
  try {
    const response = await apiRequestWithMetadata(`${path}/generate`, {
      method: 'POST',
      body,
    });
    const data = response.data || {};
    logRfqUi('GENERATION_RESPONSE_RECEIVED', {
      procurementRequestId,
      httpStatus: response.status,
      outcome: 'success',
      rfqCount: Array.isArray(data.rfqs) ? data.rfqs.length : 0,
      unmatchedItemCount: Array.isArray(data.unmatchedItems)
        ? data.unmatchedItems.length
        : 0,
      alreadyGenerated: Boolean(data.alreadyGenerated),
      responseBodyReceived: response.responseBodyReceived,
    });
    return data;
  } catch (error) {
    const level = Number.isInteger(error?.status) && error.status < 500
      ? 'warn'
      : 'error';
    logRfqUi('GENERATION_REQUEST_FAILED', {
      procurementRequestId,
      ...getErrorDetails(error),
    }, level);
    throw error;
  }
}

export async function getRfqs(params = {}) {
  logRfqUi('RFQ_LIST_REQUEST_STARTED');
  try {
    const response = await apiRequestWithMetadata(path, { params });
    const rfqs = Array.isArray(response.data) ? response.data : [];
    logRfqUi('RFQ_LIST_REQUEST_SUCCEEDED', {
      httpStatus: response.status,
      rfqCount: rfqs.length,
      responseBodyReceived: response.responseBodyReceived,
    });
    return rfqs;
  } catch (error) {
    const level = Number.isInteger(error?.status) && error.status < 500
      ? 'warn'
      : 'error';
    logRfqUi('RFQ_LIST_REQUEST_FAILED', getErrorDetails(error), level);
    throw error;
  }
}

export const getRfq = (id) => api.get(idPath(id));
export const getRfqRevisionHistory = (id) => api.get(`${idPath(id)}/revisions`);
export const getSupplierRfqRevisions = (groupId, supplierId) =>
  api.get(`${path}/groups/${encodeURIComponent(groupId)}/suppliers/${encodeURIComponent(supplierId)}/revisions`);
export const getCurrentRfqRevision = (groupId, supplierId) =>
  api.get(`${path}/groups/${encodeURIComponent(groupId)}/suppliers/${encodeURIComponent(supplierId)}/current`);
export const requestRfqRevision = (id, reasonForRevision) =>
  api.post(`${idPath(id)}/revisions`, { reasonForRevision });
export const updateRfq = (id, body) => api.put(idPath(id), body);
export const previewRfq = (id) => api.get(`${idPath(id)}/preview`);
export const sendRfq = (id) => api.post(`${idPath(id)}/send`);
export const sendRfqBatch = (rfqIds) =>
  api.post(`${path}/send-batch`, { rfqIds });
export const updateRfqStatus = (id, status) =>
  api.patch(`${idPath(id)}/status`, { status });
export const getRfqMessages = (id) => api.get(`${idPath(id)}/messages`);
export const getRfqResponses = (id) => api.get(`${idPath(id)}/responses`);
export const getSupplierQuotes = (params = {}) => api.get('/quotations', params);
export const createSupplierQuote = (body) => api.post('/quotations', body);
export const updateSupplierQuote = (id, body) =>
  api.patch(`/quotations/${encodeURIComponent(id)}`, body);
export const changeSupplierQuoteStatus = (id, body) =>
  api.patch(`/quotations/${encodeURIComponent(id)}/status`, body);
export const amendSupplierQuote = (id, body) =>
  api.post(`/quotations/${encodeURIComponent(id)}/amendments`, body);
export const getSupplierQuoteComparison = (groupId) =>
  api.get(`/quotations/groups/${encodeURIComponent(groupId)}/comparison`);