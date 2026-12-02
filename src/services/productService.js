import { api } from './api.js';

const path = '/products';
const idPath = (id) => `${path}/${encodeURIComponent(id)}`;

export async function getProducts(params = {}) {
  const result = await api.getWithMetadata(path, params);
  if (!Array.isArray(result.data) || !result.pagination) {
    throw new Error('The product service returned an unexpected response.');
  }
  return result;
}

export async function getAllProducts(params = {}) {
  const first = await getProducts({ ...params, page: 1, limit: 100 });
  const pages = Array.from(
    { length: Math.max(0, first.pagination.totalPages - 1) },
    (_, index) => index + 2,
  );
  const rest = await Promise.all(
    pages.map((page) => getProducts({ ...params, page, limit: 100 })),
  );
  return [first, ...rest].flatMap((page) => page.data);
}

export const getProduct = (id) => api.get(idPath(id));
export const createProduct = (body) => api.post(path, body);
export const updateProduct = (id, body) => api.put(idPath(id), body);
export const updateProductStatus = (id, isActive) =>
  api.patch(`${idPath(id)}/status`, { isActive });
export const addSupplierListing = (id, body) =>
  api.post(`${idPath(id)}/suppliers`, body);
export const updateSupplierListing = (id, listingId, body) =>
  api.put(
    `${idPath(id)}/suppliers/${encodeURIComponent(listingId)}`,
    body,
  );
export const removeSupplierListing = (id, listingId) =>
  api.delete(`${idPath(id)}/suppliers/${encodeURIComponent(listingId)}`);

export const productService = {
  list: getProducts,
  listAll: getAllProducts,
  get: getProduct,
  create: createProduct,
  update: updateProduct,
  updateStatus: updateProductStatus,
  addSupplierListing,
  updateSupplierListing,
  removeSupplierListing,
};
