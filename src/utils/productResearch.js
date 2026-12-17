const blockingWarningCodes = new Set([
  'ambiguous_column',
  'mapped_column_not_found',
  'mapped_specification_column_not_found',
  'missing_description',
  'missing_quantity',
  'mandatory_classification_missing',
  'invalid_structured_value',
  'invalid_permitted_tolerance',
  'source_specification_unrepresented',
]);
const nonBlockingWarningCodes = new Set([
  'specification_requires_review',
  'requirement_classification_unresolved',
  'no_specifications_supplied',
  'quantity_not_supplied',
]);

export const maximumBulkResearchItemSelection = 500;

export function areAllVisibleResearchItemsSelected(visibleItemIds, selectedIds) {
  return visibleItemIds.length > 0 &&
    visibleItemIds.every((itemId) => selectedIds.has(itemId));
}

export function pruneResearchItemSelection(selectedIds, availableItemIds) {
  const retained = new Set([...selectedIds].filter((itemId) => availableItemIds.has(itemId)));
  return retained.size === selectedIds.size ? selectedIds : retained;
}

export function getCandidateQualificationStatus(candidate) {
  const result = candidate?.automaticAssessment?.result;
  if (result === 'exact_match') return { label: 'EXACT MATCH', tone: 'verified' };
  if (result === 'non_compliant') return { label: 'MISMATCH', tone: 'review' };
  if (result === 'partial_match') return { label: 'ALTERNATIVE', tone: 'review' };
  return { label: 'UNVERIFIED', tone: 'pending' };
}

export function getCandidateRequirementStatus(candidate, requirementId) {
  const assessment = candidate?.automaticAssessment?.specificationAssessments?.find(
    (entry) => String(entry.requirementId) === String(requirementId),
  );
  if (['matched', 'match'].includes(assessment?.result)) {
    return { label: 'Matched with evidence', tone: 'verified', assessment };
  }
  if (assessment?.result === 'non_compliant') {
    return { label: 'Mismatch', tone: 'review', assessment };
  }
  return { label: 'Unverified', tone: 'pending', assessment };
}

export function toggleResearchItemSelection(selectedIds, itemIds) {
  const next = new Set(selectedIds);
  if (itemIds.every((itemId) => next.has(itemId))) {
    itemIds.forEach((itemId) => next.delete(itemId));
    return { selectedIds: next, limitExceeded: false };
  }
  const additions = itemIds.filter((itemId) => !next.has(itemId));
  if (next.size + additions.length > maximumBulkResearchItemSelection) {
    return { selectedIds: new Set(selectedIds), limitExceeded: true };
  }
  additions.forEach((itemId) => next.add(itemId));
  return { selectedIds: next, limitExceeded: false };
}

export function formatSourceValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return '[Source value]';
  }
}

export function formatCatalogueType(value) {
  return String(value || 'catalogue')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function getRequirementStatus(requirement) {
  if (requirement?.extractionStatus === 'verified') {
    return { label: 'Verified by reviewer', tone: 'verified' };
  }
  if (requirement?.extractionStatus === 'extracted') {
    return { label: 'Extracted · not verified', tone: 'extracted' };
  }
  if (requirement?.extractionStatus === 'pending') {
    return { label: 'Pending extraction', tone: 'pending' };
  }
  if (requirement?.extractionStatus === 'requiring_review') {
    return { label: 'Needs manual review', tone: 'review' };
  }
  return { label: 'Status unavailable', tone: 'unknown' };
}

export function getRowWarnings(row) {
  return Array.isArray(row?.warnings) ? row.warnings : [];
}

export function isImportRowBlocked(row) {
  return getRowWarnings(row).some((warning) =>
    blockingWarningCodes.has(warning.code) ||
    !nonBlockingWarningCodes.has(warning.code),
  ) || (row?.specificationRequirements || []).some((requirement) =>
    requirement.extractionStatus === 'verified',
  );
}

export function rowNeedsAttention(row) {
  return getRowWarnings(row).length > 0 ||
    (row?.specificationRequirements || []).some((requirement) =>
      requirement.extractionStatus === 'pending' ||
      requirement.extractionStatus === 'requiring_review' ||
      typeof requirement.isMandatory !== 'boolean',
    );
}

export function formatSpecificationValue(requirement) {
  if (['dimension', 'compound'].includes(requirement?.type)) {
    return (requirement.components || []).map((component) =>
      `${component.name}: ${formatSourceValue(component.value)}${component.unit ? ` ${component.unit}` : ''}`,
    ).join('; ') || 'No structured components';
  }
  if (requirement?.type === 'range') {
    const value = requirement.structuredValue || {};
    const minimum = value.minimum === undefined ? '—' : value.minimum;
    const maximum = value.maximum === undefined ? '—' : value.maximum;
    const opening = value.minimumInclusive === false ? '(' : '[';
    const closing = value.maximumInclusive === false ? ')' : ']';
    return `${opening}${minimum}, ${maximum}${closing}${requirement.unit ? ` ${requirement.unit}` : ''}`;
  }
  const value = formatSourceValue(requirement?.structuredValue);
  return `${value}${requirement?.unit ? ` ${requirement.unit}` : ''}`;
}
