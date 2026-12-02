import { api } from './api.js';

const path = '/requests';
const idPath = (id) => `${path}/${encodeURIComponent(id)}`;
const itemPath = (id, itemId) =>
  `${idPath(id)}/items/${encodeURIComponent(itemId)}`;

export const getRequests = (params) => api.get(path, params);
export const getRequest = (id) => api.get(idPath(id));
export const createRequest = (body) => api.post(path, body);
export const updateRequest = (id, body) => api.put(idPath(id), body);
export const deleteRequest = (id) => api.delete(idPath(id));
export const updateRequestStatus = (id, status) =>
  api.patch(`${idPath(id)}/status`, { status });
export const addRequestItem = (id, body) =>
  api.post(`${idPath(id)}/items`, body);
export const updateRequestItem = (id, itemId, body) =>
  api.put(itemPath(id, itemId), body);
export const removeRequestItem = (id, itemId) =>
  api.delete(itemPath(id, itemId));

export const requestService = {
  list: getRequests,
  get: getRequest,
  create: createRequest,
  update: updateRequest,
  remove: deleteRequest,
  updateStatus: updateRequestStatus,
  addItem: addRequestItem,
  updateItem: updateRequestItem,
  removeItem: removeRequestItem,
};
