import { useState } from 'react';
import Button from '../ui/Button.jsx';
import { appendCandidatePrice } from '../../services/productResearchService.js';

const initialState = {
  listedPrice: '',
  currency: '',
  priceBasis: '',
  packQuantity: '',
  unitOfMeasure: '',
  normalizedComparableUnitPrice: '',
  normalizedComparableUnit: '',
  vatStatus: 'unknown',
  deliveryStatus: 'unknown',
  deliveryCost: '',
  deliveryCurrency: '',
};

function optionalNumber(value) {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export default function ResearchCandidatePriceForm({
  candidate,
  runId,
  onSaved,
}) {
  const [values, setValues] = useState(initialState);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const listedPrice = optionalNumber(values.listedPrice);
    const comparablePrice = optionalNumber(values.normalizedComparableUnitPrice);
    const packQuantity = optionalNumber(values.packQuantity);
    const deliveryCost = optionalNumber(values.deliveryCost);
    if (
      listedPrice === null ||
      comparablePrice === null ||
      packQuantity === null ||
      deliveryCost === null
    ) {
      setError('Enter valid non-negative prices and quantities.');
      setSaving(false);
      return;
    }
    if (
      Boolean(values.normalizedComparableUnitPrice.trim()) !==
      Boolean(values.normalizedComparableUnit.trim())
    ) {
      setError('Comparable unit price and unit must be supplied together.');
      setSaving(false);
      return;
    }
    if (values.deliveryStatus === 'extra' && (
      deliveryCost === undefined || !values.deliveryCurrency.trim()
    )) {
      setError('Extra delivery requires its amount and currency.');
      setSaving(false);
      return;
    }
    try {
      await appendCandidatePrice(runId, candidate._id, {
        listedPrice,
        currency: values.currency.trim().toUpperCase(),
        priceBasis: values.priceBasis.trim(),
        ...(packQuantity !== undefined ? { packQuantity } : {}),
        ...(values.unitOfMeasure.trim() ? { unitOfMeasure: values.unitOfMeasure.trim() } : {}),
        ...(comparablePrice !== undefined
          ? {
            normalizedComparableUnitPrice: comparablePrice,
            normalizedComparableUnit: values.normalizedComparableUnit.trim(),
          }
          : {}),
        vatStatus: values.vatStatus,
        deliveryStatus: values.deliveryStatus,
        ...(deliveryCost !== undefined ? { deliveryCost } : {}),
        ...(values.deliveryCurrency.trim()
          ? { deliveryCurrency: values.deliveryCurrency.trim().toUpperCase() }
          : {}),
        sourceUrl: candidate.pageInspection?.finalUrl || candidate.productUrl,
      });
      setValues(initialState);
      onSaved();
    } catch (saveError) {
      setError(saveError.message || 'The price observation could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="research-candidate-price-form" onSubmit={submit}>
      <p className="field-hint">
        Only record a comparable unit price when the page confirms the pack size and unit.
        Unknown VAT or delivery treatment is retained but excluded from ranking.
      </p>
      <div className="research-candidate-edit__grid">
        <label className="field">
          <span>Listed price *</span>
          <input
            min="0"
            onChange={(event) => update('listedPrice', event.target.value)}
            required
            step="any"
            type="number"
            value={values.listedPrice}
          />
        </label>
        <label className="field">
          <span>Currency *</span>
          <input
            maxLength="3"
            onChange={(event) => update('currency', event.target.value)}
            required
            value={values.currency}
          />
        </label>
        <label className="field research-candidate-edit__wide">
          <span>Price basis *</span>
          <input
            onChange={(event) => update('priceBasis', event.target.value)}
            placeholder="e.g. each, pack of 10"
            required
            value={values.priceBasis}
          />
        </label>
        <label className="field">
          <span>Pack quantity</span>
          <input
            min="0"
            onChange={(event) => update('packQuantity', event.target.value)}
            step="any"
            type="number"
            value={values.packQuantity}
          />
        </label>
        <label className="field">
          <span>Pack unit</span>
          <input
            onChange={(event) => update('unitOfMeasure', event.target.value)}
            value={values.unitOfMeasure}
          />
        </label>
        <label className="field">
          <span>Comparable unit price</span>
          <input
            min="0"
            onChange={(event) => update('normalizedComparableUnitPrice', event.target.value)}
            step="any"
            type="number"
            value={values.normalizedComparableUnitPrice}
          />
        </label>
        <label className="field">
          <span>Comparable unit</span>
          <input
            onChange={(event) => update('normalizedComparableUnit', event.target.value)}
            value={values.normalizedComparableUnit}
          />
        </label>
        <label className="field">
          <span>VAT status</span>
          <select onChange={(event) => update('vatStatus', event.target.value)} value={values.vatStatus}>
            <option value="unknown">Unknown</option>
            <option value="included">Included</option>
            <option value="excluded">Excluded</option>
            <option value="not_applicable">Not applicable</option>
          </select>
        </label>
        <label className="field">
          <span>Delivery treatment</span>
          <select
            onChange={(event) => update('deliveryStatus', event.target.value)}
            value={values.deliveryStatus}
          >
            <option value="unknown">Unknown</option>
            <option value="included">Included</option>
            <option value="extra">Extra cost</option>
          </select>
        </label>
        {values.deliveryStatus === 'extra' && (
          <>
            <label className="field">
              <span>Delivery cost *</span>
              <input
                min="0"
                onChange={(event) => update('deliveryCost', event.target.value)}
                required
                step="any"
                type="number"
                value={values.deliveryCost}
              />
            </label>
            <label className="field">
              <span>Delivery currency *</span>
              <input
                maxLength="3"
                onChange={(event) => update('deliveryCurrency', event.target.value)}
                required
                value={values.deliveryCurrency}
              />
            </label>
          </>
        )}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button disabled={saving} type="submit" variant="secondary">
        {saving ? 'Saving price…' : 'Save price observation'}
      </Button>
    </form>
  );
}
