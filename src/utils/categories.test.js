import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCategoryPath,
  getSupplierCategoryMatch,
  normalizeCoverageIds,
} from './categories.js';

const categories = [
  { _id: 'building', name: 'Building', parentCategory: null },
  { _id: 'cement', name: 'Cement', parentCategory: 'building' },
  { _id: 'electrical', name: 'Electrical', parentCategory: null },
  { _id: 'cables', name: 'Cables', parentCategory: 'electrical' },
];

test('builds category paths from actual parent references', () => {
  assert.deepEqual(
    getCategoryPath('cement', categories).map((category) => category.name),
    ['Building', 'Cement'],
  );
});

test('normalizes duplicate IDs and removes child IDs covered by a selected parent', () => {
  assert.deepEqual(
    normalizeCoverageIds(['building', 'cement', 'cement', 'cables'], categories).sort(),
    ['building', 'cables'],
  );
});

test('recognizes exact subcategory and broad parent supplier coverage', () => {
  assert.equal(
    getSupplierCategoryMatch({ categories: ['cement'] }, 'cement', categories),
    'specific',
  );
  assert.equal(
    getSupplierCategoryMatch({ categories: ['building'] }, 'cement', categories),
    'broad',
  );
  assert.equal(
    getSupplierCategoryMatch({ categories: ['electrical'] }, 'cement', categories),
    'none',
  );
});
