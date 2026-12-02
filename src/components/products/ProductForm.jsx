import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Button from '../ui/Button.jsx';
import FormSection from '../ui/FormSection.jsx';
import SupplierListingForm from './SupplierListingForm.jsx';
import CategoryTreeSelector from '../categories/CategoryTreeSelector.jsx';
import CategoryPath from '../categories/CategoryPath.jsx';

function toSpecificationsText(value) {
  return value === undefined || value === null || value === ''
    ? ''
    : JSON.stringify(value, null, 2);
}

function getListingName(listing, suppliers) {
  return suppliers.find((supplier) => supplier._id === listing.supplier)?.companyName
    || 'Supplier unavailable';
}

export default function ProductForm({
  product,
  categories,
  suppliers,
  onSubmit,
  onCancel,
  submitting = false,
}) {
  const [form, setForm] = useState(() => ({
    name: product?.name || '',
    sku: product?.sku || '',
    description: product?.description || '',
    category: typeof product?.category === 'object'
      ? product.category?._id || ''
      : product?.category || '',
    baseUnit: product?.baseUnit || '',
    specifications: toSpecificationsText(product?.specifications),
    notes: product?.notes || '',
  }));
  const [supplierListings, setSupplierListings] = useState([]);
  const [listingEditor, setListingEditor] = useState(false);
  const [error, setError] = useState('');
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  function saveListing(listing) {
    setSupplierListings((current) => [...current, listing]);
    setListingEditor(false);
  }

  function submit(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.category || !form.baseUnit.trim()) {
      setError('Product name, category and base unit are required.');
      return;
    }

    let specifications;
    if (form.specifications.trim()) {
      try {
        specifications = JSON.parse(form.specifications);
      } catch {
        setError('Specifications must be valid JSON. Use an object, array, string or number.');
        return;
      }
    }

    setError('');
    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      description: form.description.trim(),
      category: form.category,
      baseUnit: form.baseUnit.trim(),
      ...(specifications !== undefined ? { specifications } : {}),
      notes: form.notes.trim(),
    };
    if (!product) payload.supplierListings = supplierListings;
    onSubmit(payload);
  }

  if (listingEditor) {
    return (
      <SupplierListingForm
        categories={categories}
        excludedSupplierIds={supplierListings.map((listing) => listing.supplier)}
        productCategoryId={form.category}
        onCancel={() => setListingEditor(false)}
        onSubmit={saveListing}
        suppliers={suppliers}
      />
    );
  }

  return (
    <form className="form-stack entity-form" onSubmit={submit}>
      {error && <div className="form-error" role="alert">{error}</div>}
      <FormSection description="Product catalogue identity and base unit." title="Product information">
        <div className="form-grid form-grid--two">
          <label className="field"><span>Product name <i>*</i></span>
            <input autoFocus onChange={(event) => update('name', event.target.value)} required value={form.name} />
          </label>
          <label className="field"><span>SKU</span>
            <input onChange={(event) => update('sku', event.target.value)} value={form.sku} />
          </label>
          <CategoryTreeSelector
            categories={categories}
            label="Category"
            onChange={(value) => update('category', value)}
            required
            value={form.category}
          />
          {form.category && (
            <p className="field-hint field--full">
              Selected category path: <strong><CategoryPath categoryId={form.category} categories={categories} /></strong>
            </p>
          )}
          <label className="field"><span>Base unit <i>*</i></span>
            <input onChange={(event) => update('baseUnit', event.target.value)} placeholder="e.g. each, kg, L" required value={form.baseUnit} />
          </label>
          <label className="field field--full"><span>Description</span>
            <textarea onChange={(event) => update('description', event.target.value)} rows="3" value={form.description} />
          </label>
        </div>
      </FormSection>
      <FormSection description="Enter any valid JSON value supported by the product model." title="Specifications">
        <label className="field"><span>Specifications (JSON)</span>
          <textarea className="code-input" onChange={(event) => update('specifications', event.target.value)} placeholder={'{\n  "material": "Stainless steel",\n  "grade": "304"\n}'} rows="5" spellCheck="false" value={form.specifications} />
        </label>
      </FormSection>
      {!product && (
        <FormSection description="Supplier-specific units and codes are separate from the catalogue base unit." title="Supplier listings">
          <div className="field-heading">
            <span>{supplierListings.length} listing{supplierListings.length === 1 ? '' : 's'} added</span>
            <button className="subtle-link" disabled={supplierListings.length >= suppliers.length} onClick={() => setListingEditor(true)} type="button"><Plus size={14} /> Add supplier listing</button>
          </div>
          {supplierListings.length ? (
            <div className="form-item-list">
              {supplierListings.map((listing, index) => (
                <div className="form-item-row" key={`${listing.supplier}-${index}`}>
                  <span className="form-item-row__main"><strong>{getListingName(listing, suppliers)}</strong><span>{listing.unit}{listing.supplierProductCode ? ` · ${listing.supplierProductCode}` : ''}</span></span>
                  <button aria-label={`Remove listing for ${getListingName(listing, suppliers)}`} className="icon-button icon-button--quiet" onClick={() => setSupplierListings((current) => current.filter((_, position) => position !== index))} type="button"><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
          ) : <p className="field-hint">Supplier listings are optional and can also be added later.</p>}
        </FormSection>
      )}
      <FormSection title="Notes">
        <label className="field"><span>Internal notes</span>
          <textarea onChange={(event) => update('notes', event.target.value)} rows="3" value={form.notes} />
        </label>
      </FormSection>
      <div className="form-actions">
        <Button onClick={onCancel} variant="secondary">Cancel</Button>
        <Button disabled={submitting} type="submit">{submitting ? 'Saving…' : product ? 'Save changes' : 'Create product'}</Button>
      </div>
    </form>
  );
}
