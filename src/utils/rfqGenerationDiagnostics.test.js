import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import RfqGenerationDiagnostics from '../components/RfqGenerationDiagnostics.js';
import { getRfqGenerationDiagnostics } from './rfqGenerationDiagnostics.js';

test('renders readable unmatched item details from an RFQ generation 422 error', () => {
  const diagnostics = getRfqGenerationDiagnostics({
    status: 422,
    data: {
      unmatchedItems: [{
        requestItem: 'request-item-1',
        productName: 'Acid resistant jackets',
        quantity: 22,
        unit: 'units',
        reason: 'category_missing',
        specifications: {
          material: 'PVC',
          sizes: ['M', 'L'],
        },
      }],
    },
  });

  assert.deepEqual(diagnostics, [{
    key: 'request-item-1',
    productName: 'Acid resistant jackets',
    quantity: '22 units',
    reason: 'Category is not assigned',
    specifications: 'material: PVC; sizes: ["M","L"]',
  }]);

  const markup = renderToStaticMarkup(
    createElement(RfqGenerationDiagnostics, { items: diagnostics }),
  );
  assert.match(markup, /Acid resistant jackets/);
  assert.match(markup, /22 units/);
  assert.match(markup, /Category is not assigned/);
  assert.match(markup, /material: PVC; sizes:/);
});

test('does not expose diagnostics from unrelated HTTP errors', () => {
  assert.deepEqual(
    getRfqGenerationDiagnostics({
      status: 500,
      data: { unmatchedItems: [{ productName: 'Internal error details' }] },
    }),
    [],
  );
});
