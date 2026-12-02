import { api } from './api.js';

const path = '/suppliers';
const idPath = (id) => `${path}/${encodeURIComponent(id)}`;

export async function getSuppliers(params = {}) {
  const result = await api.getWithMetadata(path, params);
  if (!Array.isArray(result.data) || !result.pagination) {
    throw new Error('The supplier service returned an unexpected response.');
  }
  return result;
}

export async function getAllSuppliers(params = {}) {
  const first = await getSuppliers({ ...params, page: 1, limit: 100 });
  const pages = Array.from(
    { length: Math.max(0, first.pagination.totalPages - 1) },
    (_, index) => index + 2,
  );
  const rest = await Promise.all(
    pages.map((page) => getSuppliers({ ...params, page, limit: 100 })),
  );
  return [first, ...rest].flatMap((page) => page.data);
}

export const getSupplier = (id) => api.get(idPath(id));
export const createSupplier = (body) => api.post(path, body);
export const updateSupplier = (id, body) => api.put(idPath(id), body);
export const updateSupplierStatus = (id, isActive) =>
  api.patch(`${idPath(id)}/status`, { isActive });

export const supplierService = {
  list: getSuppliers,
  listAll: getAllSuppliers,
  get: getSupplier,
  create: createSupplier,
  update: updateSupplier,
  updateStatus: updateSupplierStatus,
};
