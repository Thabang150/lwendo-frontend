import { api } from './api.js';

const path = '/categories';
const idPath = (id) => `${path}/${encodeURIComponent(id)}`;

export const getCategories = (params) => api.get(path, params);
export const getCategory = (id) => api.get(idPath(id));
export const createCategory = (body) => api.post(path, body);
export const updateCategory = (id, body) => api.put(idPath(id), body);
export const deleteCategory = (id) => api.delete(idPath(id));

export const categoryService = {
  list: getCategories,
  get: getCategory,
  create: createCategory,
  update: updateCategory,
  remove: deleteCategory,
};
