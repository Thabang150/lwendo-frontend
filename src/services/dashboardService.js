import { getCategories } from './categoryService.js';
import { getProducts } from './productService.js';
import { getRequests } from './requestService.js';
import { getSuppliers } from './supplierService.js';

function readMetric(result, label, isValid, select, unavailable) {
  if (result.status === 'rejected') {
    unavailable.push(`${label}: ${result.reason?.message || 'unavailable'}`);
    return null;
  }

  if (!isValid(result.value)) {
    unavailable.push(`${label}: the backend returned an unexpected response`);
    return null;
  }

  return select(result.value);
}

export async function getDashboardOverview() {
  const [
    categories,
    suppliers,
    activeSuppliers,
    products,
    activeProducts,
    requests,
  ] = await Promise.allSettled([
    getCategories(),
    getSuppliers({ page: 1, limit: 1 }),
    getSuppliers({ page: 1, limit: 1, isActive: true }),
    getProducts({ page: 1, limit: 1 }),
    getProducts({ page: 1, limit: 1, isActive: true }),
    getRequests(),
  ]);

  if (requests.status === 'rejected') {
    throw requests.reason;
  }
  if (!Array.isArray(requests.value)) {
    throw new Error('The request service returned an unexpected response.');
  }

  const unavailable = [];
  return {
    totalCategories: readMetric(
      categories,
      'Categories',
      Array.isArray,
      (value) => value.length,
      unavailable,
    ),
    totalSuppliers: readMetric(
      suppliers,
      'Suppliers',
      (value) => Array.isArray(value.data) && Number.isFinite(value.pagination?.total),
      (value) => value.pagination.total,
      unavailable,
    ),
    activeSuppliers: readMetric(
      activeSuppliers,
      'Active suppliers',
      (value) => Array.isArray(value.data) && Number.isFinite(value.pagination?.total),
      (value) => value.pagination.total,
      unavailable,
    ),
    totalProducts: readMetric(
      products,
      'Products',
      (value) => Array.isArray(value.data) && Number.isFinite(value.pagination?.total),
      (value) => value.pagination.total,
      unavailable,
    ),
    activeProducts: readMetric(
      activeProducts,
      'Active products',
      (value) => Array.isArray(value.data) && Number.isFinite(value.pagination?.total),
      (value) => value.pagination.total,
      unavailable,
    ),
    totalRequests: requests.value.length,
    recentRequests: [...requests.value]
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt) -
          new Date(a.updatedAt || a.createdAt),
      )
      .slice(0, 5),
    unavailable,
  };
}
