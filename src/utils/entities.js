export function getId(value) {
  if (value && typeof value === 'object') {
    return value._id || value.id || '';
  }
  return value || '';
}

export function getDisplayName(value, fallback = 'Unknown') {
  if (value && typeof value === 'object') {
    return value.name || value.companyName || value.tradingName || fallback;
  }
  return fallback;
}

export function getCategoryName(categoryId, categories) {
  const id = getId(categoryId);
  const category = categories.find((entry) => getId(entry) === id);
  return category?.name || 'Unassigned category';
}

export function getSupplierName(supplier) {
  return getDisplayName(supplier, 'Supplier unavailable');
}

export function compactObject(object) {
  return Object.fromEntries(
    Object.entries(object).filter(([, value]) => value !== '' && value !== null && value !== undefined),
  );
}
