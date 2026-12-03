import { api } from './api.js';

const path = '/rfqs';
const idPath = (id) => `${path}/${encodeURIComponent(id)}`;

export const generateRfqs = (procurementRequestId, responseDeadline) =>
  api.post(`${path}/generate`, {
    procurementRequestId,
    ...(responseDeadline ? { responseDeadline } : {}),
  });

export const getRfqs = (params = {}) => api.get(path, params);
export const getRfq = (id) => api.get(idPath(id));
export const updateRfq = (id, body) => api.put(idPath(id), body);
export const previewRfq = (id) => api.get(`${idPath(id)}/preview`);
export const sendRfq = (id) => api.post(`${idPath(id)}/send`);
export const sendRfqBatch = (rfqIds) =>
  api.post(`${path}/send-batch`, { rfqIds });
export const updateRfqStatus = (id, status) =>
  api.patch(`${idPath(id)}/status`, { status });
export const getRfqMessages = (id) => api.get(`${idPath(id)}/messages`);
export const getRfqResponses = (id) => api.get(`${idPath(id)}/responses`);
