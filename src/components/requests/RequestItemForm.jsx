import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import CategoryTreeSelector from '../categories/CategoryTreeSelector.jsx';
import { getCategoryPath } from '../../utils/categories.js';
import { getId } from '../../utils/entities.js';
import Button from '../ui/Button.jsx';

function itemToFields(item) {
  const specifications = item?.specifications;
  const entries = specifications && typeof specifications === 'object'
    ? Object.entries(specifications)
    : [];
  return {
    productName: item?.productName || '',
    quantity: item?.quantity ?? '',
    unit: item?.unit || '',
    category: getId(item?.category) || '',
    product: getId(item?.product) || '',
    notes: item?.notes || '',
    specifications: entries.length ? entries.map(([key, value]) => ({ key, value: String(value) })) : [{ key: '', value: '' }],
  };
}

export default function RequestItemForm({
  item,
  categories = [],
  onSubmit,
  onCancel,
  submitting = false,
}) {
  const [form, setForm] = useState(() => itemToFields(item));
  const [error, setError] = useState('');
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  function submit(event) {
    event.preventDefault();
    const quantity = Number(form.quantity);
    if (!form.productName.trim() || !form.unit.trim() || !form.quantity || !Number.isFinite(quantity) || quantity <= 0) {
      setError('Enter a product name, a quantity greater than zero, and a unit.');
      return;
    }
    const specs = {};
    for (const field of form.specifications) {
      const key = field.key.trim();
      const value = field.value.trim();
      if (key && value) specs[key] = value;
      else if (key || value) {
        setError('Complete both the specification name and value, or remove the empty row.');
        return;
      }
    }
    setError('');
    onSubmit({
      productName: form.productName.trim(),
      quantity,
      unit: form.unit.trim(),
      category: form.category || null,
      product: form.product || null,
      specifications: specs,
      notes: form.notes.trim(),
    });
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="form-grid form-grid--two">
        <label className="field"><span>Product name <i>*</i></span>
          <input autoFocus onChange={(event) => update('productName', event.target.value)} placeholder="e.g. Road marking paint" value={form.productName} />
        </label>
        <label className="field"><span>Quantity <i>*</i></span>
          <input min="0.01" onChange={(event) => update('quantity', event.target.value)} placeholder="e.g. 350" step="any" type="number" value={form.quantity} />
        </label>
      </div>
      <label className="field"><span>Unit <i>*</i></span>
        <input onChange={(event) => update('unit', event.target.value)} placeholder="e.g. L, kg, boxes" value={form.unit} />
      </label>
      <CategoryTreeSelector
        categories={categories}
        label="Category (recommended)"
        onChange={(value) => update('category', value)}
        placeholder="Choose the most suitable category"
        value={form.category}
      />
      <p className="field-hint">
        Choose the most specific suitable category, preferably a subcategory.
      </p>
      {form.category && (
        <p className="field-hint">
          Selected category path:{' '}
          <strong>
            {getCategoryPath(form.category, categories)
              .map((category) => category.name)
              .join(' → ')}
          </strong>
        </p>
      )}
      <div className="field">
        <div className="field-heading"><span>Specifications</span>
          <button
            className="subtle-link"
            onClick={() => update('specifications', [...form.specifications, { key: '', value: '' }])}
            type="button"
          ><Plus size={14} /> Add field</button>
        </div>
        <div className="spec-list">
          {form.specifications.map((spec, index) => (
            <div className="spec-row" key={`spec-${index}`}>
              <input aria-label={`Specification ${index + 1} name`} onChange={(event) => {
                const next = [...form.specifications];
                next[index] = { ...next[index], key: event.target.value };
                update('specifications', next);
              }} placeholder="Name (e.g. Colour)" value={spec.key} />
              <input aria-label={`Specification ${index + 1} value`} onChange={(event) => {
                const next = [...form.specifications];
                next[index] = { ...next[index], value: event.target.value };
                update('specifications', next);
              }} placeholder="Value (e.g. White)" value={spec.value} />
              {form.specifications.length > 1 && (
                <button aria-label={`Remove specification ${index + 1}`} className="icon-button icon-button--quiet" onClick={() => update('specifications', form.specifications.filter((_, i) => i !== index))} type="button"><Trash2 size={15} /></button>
              )}
            </div>
          ))}
        </div>
      </div>
      <label className="field"><span>Notes</span>
        <textarea onChange={(event) => update('notes', event.target.value)} placeholder="Any additional details…" rows="3" value={form.notes} />
      </label>
      <div className="form-actions">
        <Button onClick={onCancel} variant="secondary">Cancel</Button>
        <Button disabled={submitting} type="submit">{submitting ? 'Saving…' : item ? 'Save item' : 'Add item'}</Button>
      </div>
    </form>
  );
}
