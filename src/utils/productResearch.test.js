import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areAllVisibleResearchItemsSelected,
  formatCatalogueType,
  formatSourceValue,
  formatSpecificationValue,
  getCandidateQualificationStatus,
  getCandidateRequirementStatus,
  getRequirementStatus,
  isImportRowBlocked,
  maximumBulkResearchItemSelection,
  pruneResearchItemSelection,
  rowNeedsAttention,
  toggleResearchItemSelection,
} from './productResearch.js';

test('formats original values without assuming a numeric quantity', () => {
  assert.equal(formatSourceValue('1:2'), '1:2');
  assert.equal(formatSourceValue(12), '12');
  assert.equal(formatSourceValue(false), 'false');
  assert.equal(formatSourceValue({ formula: 'A1+B1' }), '{"formula":"A1+B1"}');
  assert.equal(formatCatalogueType('mechanical_fitter'), 'Mechanical Fitter');
});

test('renders typed specification values while keeping ranges and named components distinct', () => {
  assert.equal(
    formatSpecificationValue({
      type: 'dimension',
      components: [
        { name: 'length', value: 10, unit: 'mm' },
        { name: 'thickness', value: 2, unit: 'mm' },
      ],
    }),
    'length: 10 mm; thickness: 2 mm',
  );
  assert.equal(
    formatSpecificationValue({
      type: 'range',
      structuredValue: { minimum: 10, maximum: 20, maximumInclusive: false },
      unit: 'bar',
    }),
    '[10, 20) bar',
  );
  assert.equal(
    getRequirementStatus({ extractionStatus: 'extracted' }).label,
    'Extracted · not verified',
  );
});

test('distinguishes attention warnings from backend-blocking validation warnings', () => {
  const warningRow = {
    warnings: [{ code: 'specification_requires_review' }],
    specificationRequirements: [{
      extractionStatus: 'requiring_review',
      isMandatory: true,
    }],
  };
  assert.equal(rowNeedsAttention(warningRow), true);
  assert.equal(isImportRowBlocked(warningRow), false);
  assert.equal(isImportRowBlocked({
    warnings: [{ code: 'no_specifications_supplied' }],
  }), false);
  assert.equal(isImportRowBlocked({
    warnings: [{ code: 'new_backend_validation_warning' }],
  }), true);
  assert.equal(isImportRowBlocked({
    warnings: [{ code: 'mandatory_classification_missing' }],
  }), true);
  assert.equal(isImportRowBlocked({
    warnings: [{ code: 'quantity_not_supplied' }],
  }), false);
});

test('selects and deselects visible items without exceeding the bulk-delete limit', () => {
  const partial = toggleResearchItemSelection(new Set(['a']), ['a', 'b']);
  assert.deepEqual([...partial.selectedIds], ['a', 'b']);
  assert.equal(partial.limitExceeded, false);

  const deselected = toggleResearchItemSelection(partial.selectedIds, ['a', 'b']);
  assert.deepEqual([...deselected.selectedIds], []);

  const atLimit = new Set(
    Array.from({ length: maximumBulkResearchItemSelection }, (_, index) => `item-${index}`),
  );
  const rejected = toggleResearchItemSelection(atLimit, ['extra-item']);
  assert.equal(rejected.limitExceeded, true);
  assert.equal(rejected.selectedIds.size, maximumBulkResearchItemSelection);
  assert.equal(rejected.selectedIds.has('extra-item'), false);
});

test('displays candidate assessment outcomes and leaves unassessed requirements unverified', () => {
  const candidate = {
    automaticAssessment: {
      result: 'not_assessed',
      specificationAssessments: [{
        requirementId: 'req-1',
        result: 'matched',
        evidence: 'Manufacturer page states the rating.',
      }],
    },
    humanReview: { status: 'pending' },
  };
  assert.equal(getCandidateQualificationStatus(candidate).label, 'UNVERIFIED');
  assert.equal(
    getCandidateRequirementStatus(candidate, 'req-1').label,
    'Matched with evidence',
  );
  assert.equal(
    getCandidateRequirementStatus(candidate, 'req-2').label,
    'Unverified',
  );
  assert.equal(
    getCandidateQualificationStatus({
      automaticAssessment: { result: 'non_compliant' },
    }).label,
    'MISMATCH',
  );
  assert.equal(
    getCandidateQualificationStatus({
      automaticAssessment: { result: 'exact_match' },
    }).label,
    'EXACT MATCH',
  );
});

test('derives select-all state from the current visible items and prunes deleted selections', () => {
  const selected = new Set(['a', 'b']);
  assert.equal(areAllVisibleResearchItemsSelected([], selected), false);
  assert.equal(areAllVisibleResearchItemsSelected(['a', 'b'], new Set()), false);
  assert.equal(areAllVisibleResearchItemsSelected(['a', 'b'], new Set(['a'])), false);
  assert.equal(areAllVisibleResearchItemsSelected(['a', 'b'], selected), true);

  // Filtering or pagination scopes the checkbox to the items currently shown.
  assert.equal(areAllVisibleResearchItemsSelected(['b'], selected), true);
  assert.equal(areAllVisibleResearchItemsSelected(['c'], selected), false);

  const refreshedSelection = pruneResearchItemSelection(
    new Set(['a', 'removed']),
    new Set(['a', 'b']),
  );
  assert.deepEqual([...refreshedSelection], ['a']);
  assert.deepEqual(
    [...pruneResearchItemSelection(selected, new Set(['a', 'b']))],
    ['a', 'b'],
  );
});
