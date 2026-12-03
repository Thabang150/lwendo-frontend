import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { getId } from '../../utils/entities.js';
import Button from '../ui/Button.jsx';
import RequestItemForm from './RequestItemForm.jsx';

function normalizeItem(item) {
  const specifications = item?.specifications;
  const entries = specifications && typeof specifications === 'object'
    ? Object.entries(specifications).map(([key, value]) => ({ key, value: String(value) }))
    : [];
  return {
    productName: item?.productName || '',
    quantity: item?.quantity ?? '',
    unit: item?.unit || '',
    category: getId(item?.category) || '',
    product: getId(item?.product) || '',
    notes: item?.notes || '',
    specifications: entries.length ? entries : [{ key: '', value: '' }],
  };
}

function itemToPayload(item) {
  const specifications = {};
  item.specifications.forEach(({ key, value }) => {
    if (key.trim() && value.trim()) specifications[key.trim()] = value.trim();
  });
  return {
    productName: item.productName.trim(),
    quantity: Number(item.quantity),
    unit: item.unit.trim(),
    category: item.category || null,
    product: item.product || null,
    specifications,
    notes: item.notes.trim(),
  };
}

export default function RequestForm({
  request,
  categories = [],
  onSubmit,
  onCancel,
  submitting = false,
}) {
  const [title, setTitle] = useState(request?.title || '');
  const [description, setDescription] = useState(request?.description || '');
  const [items, setItems] = useState((request?.items || []).map(normalizeItem));
  const [itemEditor, setItemEditor] = useState(null);
  const [error, setError] = useState('');

  function saveItem(item) {
    const normalized = normalizeItem(item);
    if (itemEditor.index === null) setItems((current) => [...current, normalized]);
    else setItems((current) => current.map((value, index) => index === itemEditor.index ? normalized : value));
    setItemEditor(null);
  }

  function submit(event) {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a title for this request.');
      return;
    }
    setError('');
    const validItems = items.filter((item) => item.productName.trim() || item.quantity || item.unit);
    onSubmit({
      title: title.trim(),
      description: description.trim(),
      items: validItems.map(itemToPayload),
    });
  }

  if (itemEditor) {
    return (
      <RequestItemForm
        categories={categories}
        item={itemEditor.index === null ? null : items[itemEditor.index]}
        onCancel={() => setItemEditor(null)}
        onSubmit={saveItem}
      />
    );
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      {error && <div className="form-error" role="alert">{error}</div>}
      <label className="field"><span>Request title <i>*</i></span>
        <input autoFocus onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Workshop consumables" value={title} />
      </label>
      <label className="field"><span>Description</span>
        <textarea onChange={(event) => setDescription(event.target.value)} placeholder="What is this request for?" rows="3" value={description} />
      </label>
      <div className="field">
        <div className="field-heading"><span>Request items <small className="optional-label">Optional</small></span>
          <button className="subtle-link" onClick={() => setItemEditor({ index: null })} type="button"><Plus size={14} /> Add item</button>
        </div>
        {items.length > 0 ? (
          <div className="form-item-list">
            {items.map((item, index) => (
              <div className="form-item-row" key={`item-${index}`}>
                <button className="form-item-row__main" onClick={() => setItemEditor({ index })} type="button">
                  <strong>{item.productName || 'Unnamed item'}</strong>
                  <span>{item.quantity || '—'} {item.unit}</span>
                </button>
                <button aria-label={`Remove ${item.productName || 'item'}`} className="icon-button icon-button--quiet" onClick={() => setItems((current) => current.filter((_, i) => i !== index))} type="button"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        ) : <p className="field-hint">You can add request items now or add them later.</p>}
      </div>
      <div className="form-actions">
        <Button onClick={onCancel} variant="secondary">Cancel</Button>
        <Button disabled={submitting} type="submit">{submitting ? 'Saving…' : request ? 'Save changes' : 'Create request'}</Button>
      </div>
    </form>
  );
}
