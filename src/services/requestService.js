import { apiRequest } from './api.js';

const requestPath = '/requests';
const jsonBody = (body) => JSON.stringify(body);

export const requestService = {
  list: () => apiRequest(requestPath),
  get: (id) => apiRequest(`${requestPath}/${encodeURIComponent(id)}`),
  create: (body) =>
    apiRequest(requestPath, { method: 'POST', body: jsonBody(body) }),
  update: (id, body) =>
    apiRequest(`${requestPath}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: jsonBody(body),
    }),
  remove: (id) =>
    apiRequest(`${requestPath}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  updateStatus: (id, status) =>
    apiRequest(`${requestPath}/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: jsonBody({ status }),
    }),
  addItem: (id, body) =>
    apiRequest(`${requestPath}/${encodeURIComponent(id)}/items`, {
      method: 'POST',
      body: jsonBody(body),
    }),
  updateItem: (id, itemId, body) =>
    apiRequest(
      `${requestPath}/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
      { method: 'PUT', body: jsonBody(body) },
    ),
  removeItem: (id, itemId) =>
    apiRequest(
      `${requestPath}/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
    ),
};
