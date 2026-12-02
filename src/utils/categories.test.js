import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getChildCategories,
  getCategoryPath,
  getSupplierCategoryMatch,
  getTopLevelCategories,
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

test('builds a path when the selected category is a populated reference', () => {
  assert.deepEqual(
    getCategoryPath({ _id: 'cement', name: 'Cement' }, categories)
      .map((category) => category.name),
    ['Building', 'Cement'],
  );
});

test('provides main categories and their children for hierarchy selectors', () => {
  assert.deepEqual(
    getTopLevelCategories(categories).map((category) => category._id),
    ['building', 'electrical'],
  );
  assert.deepEqual(
    getChildCategories('building', categories).map((category) => category.name),
    ['Cement'],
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
