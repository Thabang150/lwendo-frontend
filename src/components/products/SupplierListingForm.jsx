import { useState } from 'react';
import Button from '../ui/Button.jsx';
import { getId } from '../../utils/entities.js';

export default function SupplierListingForm({
  listing,
  suppliers,
  excludedSupplierIds = [],
  onSubmit,
  onCancel,
  submitting = false,
}) {
  const [form, setForm] = useState(() => ({
    supplier: getId(listing?.supplier),
    supplierProductCode: listing?.supplierProductCode || '',
    unit: listing?.unit || '',
    packaging: listing?.packaging || '',
    minimumOrderQuantity: listing?.minimumOrderQuantity ?? '',
    leadTimeDays: listing?.leadTimeDays ?? '',
    isActive: listing?.isActive ?? true,
    notes: listing?.notes || '',
  }));
  const [error, setError] = useState('');
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const availableSuppliers = suppliers.filter((supplier) =>
    !excludedSupplierIds.includes(supplier._id) || supplier._id === form.supplier,
  );

  function submit(event) {
    event.preventDefault();
    const minimumOrderQuantity = form.minimumOrderQuantity === ''
      ? undefined
      : Number(form.minimumOrderQuantity);
    const leadTimeDays = form.leadTimeDays === ''
      ? undefined
      : Number(form.leadTimeDays);
    if (!form.supplier || !form.unit.trim()) {
      setError('Select a supplier and enter the supplier listing unit.');
      return;
    }
    if (
      (minimumOrderQuantity !== undefined &&
        (!Number.isFinite(minimumOrderQuantity) || minimumOrderQuantity <= 0)) ||
      (leadTimeDays !== undefined &&
        (!Number.isFinite(leadTimeDays) || leadTimeDays < 0))
    ) {
      setError('Minimum order quantity must be greater than zero and lead time cannot be negative.');
      return;
    }

    setError('');
    onSubmit({
      supplier: form.supplier,
      supplierProductCode: form.supplierProductCode.trim(),
      unit: form.unit.trim(),
      packaging: form.packaging.trim(),
      ...(minimumOrderQuantity !== undefined ? { minimumOrderQuantity } : {}),
      ...(leadTimeDays !== undefined ? { leadTimeDays } : {}),
      isActive: form.isActive,
      notes: form.notes.trim(),
    });
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      {error && <div className="form-error" role="alert">{error}</div>}
      <label className="field"><span>Supplier <i>*</i></span>
        <select autoFocus onChange={(event) => update('supplier', event.target.value)} value={form.supplier}>
          <option value="">Select a supplier</option>
          {availableSuppliers.map((supplier) => (
            <option key={supplier._id} value={supplier._id}>
              {supplier.companyName}{supplier.isActive ? '' : ' (inactive)'}
            </option>
          ))}
        </select>
      </label>
      <div className="form-grid form-grid--two">
        <label className="field"><span>Supplier product code</span>
          <input onChange={(event) => update('supplierProductCode', event.target.value)} value={form.supplierProductCode} />
        </label>
        <label className="field"><span>Supplier unit <i>*</i></span>
          <input onChange={(event) => update('unit', event.target.value)} placeholder="e.g. carton, bag" value={form.unit} />
        </label>
        <label className="field"><span>Packaging</span>
          <input onChange={(event) => update('packaging', event.target.value)} placeholder="e.g. 10 kg bag" value={form.packaging} />
        </label>
        <label className="field"><span>Minimum order quantity</span>
          <input min="0.01" onChange={(event) => update('minimumOrderQuantity', event.target.value)} step="any" type="number" value={form.minimumOrderQuantity} />
        </label>
        <label className="field"><span>Lead time (days)</span>
          <input min="0" onChange={(event) => update('leadTimeDays', event.target.value)} step="1" type="number" value={form.leadTimeDays} />
        </label>
      </div>
      <label className="checkbox-field">
        <input checked={form.isActive} onChange={(event) => update('isActive', event.target.checked)} type="checkbox" />
        <span>Listing is active</span>
      </label>
      <label className="field"><span>Notes</span>
        <textarea onChange={(event) => update('notes', event.target.value)} rows="2" value={form.notes} />
      </label>
      <div className="form-actions">
        <Button onClick={onCancel} variant="secondary">Cancel</Button>
        <Button disabled={submitting} type="submit">{submitting ? 'Saving…' : listing ? 'Save listing' : 'Add listing'}</Button>
      </div>
    </form>
  );
}
