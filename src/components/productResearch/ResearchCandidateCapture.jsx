import { useState } from 'react';
import Button from '../ui/Button.jsx';
import Modal from '../ui/Modal.jsx';
import {
  appendCandidatePrice,
  createResearchCandidate,
} from '../../services/productResearchService.js';

const initialForm = (query) => ({
  productTitle: '',
  supplierName: '',
  brand: '',
  model: '',
  manufacturerReference: '',
  productUrl: '',
  productDescription: '',
  discoveredSpecifications: '',
  imageUrl: '',
  researchSource: 'google_shopping',
  searchQuery: query || '',
  listedPrice: '',
  currency: '',
  priceBasis: '',
  vatStatus: 'unknown',
});

export default function ResearchCandidateCapture({
  runId,
  itemId,
  initialQuery = '',
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState(() => initialForm(initialQuery));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');

    const rawPrice = form.listedPrice.trim();
    const listedPrice = rawPrice ? Number(rawPrice) : undefined;
    if (rawPrice && (!Number.isFinite(listedPrice) || listedPrice < 0)) {
      setError('Enter a non-negative advertised price, or leave the price blank.');
      setSaving(false);
      return;
    }

    const currency = form.currency.trim().toUpperCase();
    const priceBasis = form.priceBasis.trim();
    const canRecordPrice = Boolean(
      rawPrice && /^[A-Z]{3}$/.test(currency) && priceBasis,
    );
    const sourceInformation = {
      researchSource: form.researchSource,
      ...(form.searchQuery.trim() ? { searchQuery: form.searchQuery.trim() } : {}),
      ...(rawPrice
        ? {
          priceAsListed: {
            value: rawPrice,
            ...(currency ? { currency } : {}),
            ...(priceBasis ? { priceBasis } : {}),
            vatStatus: form.vatStatus,
          },
        }
        : {}),
    };
    const candidatePayload = {
      productTitle: form.productTitle.trim(),
      productUrl: form.productUrl.trim(),
      sourceInformation,
      ...(form.supplierName.trim()
        ? { supplierNameSnapshot: form.supplierName.trim() }
        : {}),
      ...(form.brand.trim() ? { brand: form.brand.trim() } : {}),
      ...(form.model.trim() ? { model: form.model.trim() } : {}),
      ...(form.manufacturerReference.trim()
        ? { manufacturerReference: form.manufacturerReference.trim() }
        : {}),
      ...(form.productDescription.trim()
        ? { productDescription: form.productDescription.trim() }
        : {}),
      ...(form.discoveredSpecifications.trim()
        ? { discoveredSpecifications: form.discoveredSpecifications.trim() }
        : {}),
      ...(form.imageUrl.trim() ? { imageUrl: form.imageUrl.trim() } : {}),
    };

    let candidate;
    try {
      candidate = await createResearchCandidate(runId, itemId, candidatePayload);
    } catch (saveError) {
      setError(saveError.message || 'The candidate listing could not be saved.');
      setSaving(false);
      return;
    }

    let priceError = '';
    if (canRecordPrice) {
      try {
        await appendCandidatePrice(runId, candidate._id, {
          listedPrice,
          currency,
          priceBasis,
          vatStatus: form.vatStatus,
          sourceUrl: form.productUrl.trim(),
        });
      } catch (savePriceError) {
        priceError = savePriceError.message || 'The price observation could not be saved.';
      }
    }

    onSaved({
      candidate,
      priceRecorded: canRecordPrice && !priceError,
      priceError,
      priceCapturedAsNote: Boolean(rawPrice && !canRecordPrice),
    });
    onClose();
  }

  return (
    <Modal onClose={() => !saving && onClose()} title="Capture product listing" size="large">
      <form className="form-stack research-candidate-form" onSubmit={submit}>
        <p className="research-source-note">
          The listing URL is required. Capturing a candidate does not verify its
          specifications or approve it for price ranking.
        </p>
        <div className="research-candidate-form__grid">
          <label className="field">
            <span>Product title *</span>
            <input
              autoComplete="off"
              onChange={(event) => update('productTitle', event.target.value)}
              required
              value={form.productTitle}
            />
          </label>
          <label className="field">
            <span>Product listing URL *</span>
            <input
              onChange={(event) => update('productUrl', event.target.value)}
              placeholder="https://supplier.example/product"
              required
              type="url"
              value={form.productUrl}
            />
          </label>
          <label className="field">
            <span>Supplier / manufacturer</span>
            <input
              onChange={(event) => update('supplierName', event.target.value)}
              value={form.supplierName}
            />
          </label>
          <label className="field">
            <span>Brand</span>
            <input onChange={(event) => update('brand', event.target.value)} value={form.brand} />
          </label>
          <label className="field">
            <span>Model</span>
            <input onChange={(event) => update('model', event.target.value)} value={form.model} />
          </label>
          <label className="field">
            <span>Manufacturer part number</span>
            <input
              onChange={(event) => update('manufacturerReference', event.target.value)}
              value={form.manufacturerReference}
            />
          </label>
          <label className="field">
            <span>Product image URL</span>
            <input
              onChange={(event) => update('imageUrl', event.target.value)}
              type="url"
              value={form.imageUrl}
            />
          </label>
          <label className="field">
            <span>Research source</span>
            <select
              onChange={(event) => update('researchSource', event.target.value)}
              value={form.researchSource}
            >
              <option value="google_shopping">Google Shopping</option>
              <option value="google_search">Google Search</option>
              <option value="supplier_site">Supplier website</option>
              <option value="other">Other source</option>
            </select>
          </label>
          <label className="field research-candidate-form__wide">
            <span>Search query used</span>
            <input
              onChange={(event) => update('searchQuery', event.target.value)}
              value={form.searchQuery}
            />
          </label>
          <label className="field research-candidate-form__wide">
            <span>Product description</span>
            <textarea
              onChange={(event) => update('productDescription', event.target.value)}
              rows="3"
              value={form.productDescription}
            />
          </label>
          <label className="field research-candidate-form__wide">
            <span>Product specifications as shown</span>
            <textarea
              onChange={(event) => update('discoveredSpecifications', event.target.value)}
              rows="3"
              value={form.discoveredSpecifications}
            />
          </label>
          <label className="field">
            <span>Advertised price</span>
            <input
              min="0"
              onChange={(event) => update('listedPrice', event.target.value)}
              step="any"
              type="number"
              value={form.listedPrice}
            />
          </label>
          <label className="field">
            <span>Currency (ISO code)</span>
            <input
              maxLength="3"
              onChange={(event) => update('currency', event.target.value)}
              placeholder="ZAR"
              value={form.currency}
            />
          </label>
          <label className="field">
            <span>Price basis</span>
            <input
              onChange={(event) => update('priceBasis', event.target.value)}
              placeholder="e.g. each, pack of 10"
              value={form.priceBasis}
            />
          </label>
          <label className="field">
            <span>VAT status</span>
            <select onChange={(event) => update('vatStatus', event.target.value)} value={form.vatStatus}>
              <option value="unknown">Unknown</option>
              <option value="included">Included</option>
              <option value="excluded">Excluded</option>
              <option value="not_applicable">Not applicable</option>
            </select>
          </label>
        </div>
        <p className="field-hint">
          A price observation is recorded when the amount, a three-letter currency,
          and price basis are available. Otherwise the supplied price details are
          retained as unranked listing notes.
        </p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <Button disabled={saving} onClick={onClose} type="button" variant="secondary">
            Cancel
          </Button>
          <Button disabled={saving} type="submit">
            {saving ? 'Saving listing…' : 'Save candidate'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
