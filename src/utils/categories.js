import { getId } from './entities.js';

export function getParentId(category) {
  return getId(category?.parentCategory);
}

export function getTopLevelCategories(categories = []) {
  return categories.filter((category) => !getParentId(category));
}

export function getChildCategories(categoryId, categories = []) {
  return categories.filter((category) => getParentId(category) === getId(categoryId));
}

export function getCategoryPath(categoryId, categories = []) {
  const byId = new Map(categories.map((category) => [getId(category), category]));
  const path = [];
  const seen = new Set();
  let current = byId.get(getId(categoryId));

  while (current && !seen.has(getId(current))) {
    seen.add(getId(current));
    path.unshift(current);
    current = byId.get(getParentId(current));
  }

  return path;
}

export function normalizeCoverageIds(categoryIds = [], categories = []) {
  const selectedIds = new Set(categoryIds.map(getId).filter(Boolean));
  const categoryIdsById = new Set(categories.map(getId));

  for (const id of [...selectedIds]) {
    if (!categoryIdsById.has(id)) continue;
    const category = categories.find((entry) => getId(entry) === id);
    let parentId = getParentId(category);
    const seen = new Set();
    while (parentId && !seen.has(parentId)) {
      if (selectedIds.has(parentId)) {
        selectedIds.delete(id);
        break;
      }
      seen.add(parentId);
      const parent = categories.find((entry) => getId(entry) === parentId);
      parentId = getParentId(parent);
    }
  }

  return [...selectedIds];
}

export function getSupplierCategoryMatch(supplier, productCategoryId, categories = []) {
  const assignedIds = new Set(normalizeCoverageIds(supplier?.categories || [], categories));
  const path = getCategoryPath(productCategoryId, categories);
  if (!path.length) return 'unavailable';
  if (assignedIds.has(getId(path[path.length - 1]))) return 'specific';
  if (path.slice(0, -1).some((category) => assignedIds.has(getId(category)))) {
    return 'broad';
  }
  return 'none';
}
