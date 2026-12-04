import { createElement as h } from 'react';

export default function RfqGenerationDiagnostics({ items }) {
  if (!items.length) return null;

  return h(
    'section',
    { className: 'rfq-generation-diagnostics', role: 'alert' },
    h('h3', null, 'Items needing attention'),
    h(
      'ul',
      null,
      items.map((item) => h(
        'li',
        { key: item.key },
        h('strong', null, item.productName),
        item.quantity && h('span', null, item.quantity),
        h('p', null, h('strong', null, 'Reason:'), ` ${item.reason}`),
        item.specifications && h(
          'p',
          null,
          h('strong', null, 'Specifications:'),
          ` ${item.specifications}`,
        ),
      )),
    ),
  );
}
