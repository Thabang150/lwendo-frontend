const reasonLabels = {
  category_missing: 'Category is not assigned',
  no_matching_supplier: 'No active supplier covers this category',
};

function formatSpecifications(specifications) {
  if (typeof specifications === 'string') return specifications;
  if (specifications === null || specifications === undefined) return '';
  if (Array.isArray(specifications)) return JSON.stringify(specifications);
  if (typeof specifications !== 'object') return String(specifications);

  return Object.entries(specifications)
    .map(([name, value]) => {
      const formattedValue = value !== null && typeof value === 'object'
        ? JSON.stringify(value)
        : String(value ?? '');
      return `${name}: ${formattedValue}`;
    })
    .join('; ');
}

export function getRfqGenerationDiagnostics(error) {
  if (error?.status !== 422 || !Array.isArray(error.data?.unmatchedItems)) return [];

  return error.data.unmatchedItems.map((item, index) => {
    const requestItemId = item.requestItem?._id || item.requestItem;
    const quantity = item.quantity === null || item.quantity === undefined
      ? ''
      : String(item.quantity);

    return {
      key: String(requestItemId || item.productName || `unmatched-${index}`),
      productName: String(item.productName || 'Unnamed item'),
      quantity: [quantity, item.unit].filter(Boolean).join(' '),
      reason: reasonLabels[item.reason] ||
        String(item.reason || 'Reason unavailable').replaceAll('_', ' '),
      specifications: formatSpecifications(item.specifications),
    };
  });
}
