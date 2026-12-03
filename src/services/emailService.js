import { api, apiRequestWithMetadata, apiDownload } from './api.js';

const path = '/emails';

export async function getOutgoingEmails(params = {}) {
  return apiRequestWithMetadata(`${path}/messages`, { params });
}

export const getOutgoingEmail = (id) =>
  api.get(`${path}/messages/${encodeURIComponent(id)}`);

export async function getInboundEmails(params = {}) {
  return apiRequestWithMetadata(`${path}/inbound`, { params });
}

export const getInboundEmail = (id) =>
  api.get(`${path}/inbound/${encodeURIComponent(id)}`);

export const reviewInboundEmail = (id, body) =>
  api.patch(`${path}/inbound/${encodeURIComponent(id)}/review`, body);

export const synchronizeInbox = () => api.post(`${path}/sync`);

export const getEmailTemplates = () => api.get(`${path}/templates`);
export const createEmailTemplate = (body) => api.post(`${path}/templates`, body);
export const updateEmailTemplate = (id, body) =>
  api.put(`${path}/templates/${encodeURIComponent(id)}`, body);

export const downloadAttachment = (id) =>
  apiDownload(`${path}/attachments/${encodeURIComponent(id)}`);
