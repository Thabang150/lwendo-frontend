import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCatalogueType,
  formatSourceValue,
  formatSpecificationValue,
  getRequirementStatus,
  isImportRowBlocked,
  rowNeedsAttention,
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
