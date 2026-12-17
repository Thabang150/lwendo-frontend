import { useState } from 'react';
import Button from '../ui/Button.jsx';
import { updateResearchCandidate } from '../../services/productResearchService.js';

const editableFields = [
  ['productTitle', 'Product title'],
  ['productUrl', 'Product page URL'],
  ['supplierNameSnapshot', 'Supplier / manufacturer'],
  ['supplierWebsite', 'Supplier website'],
  ['brand', 'Brand'],
  ['model', 'Model'],
  ['manufacturerReference', 'Part number / SKU'],
  ['imageUrl', 'Image URL'],
  ['datasheetUrl', 'Datasheet URL'],
  ['productDescription', 'Description'],
];

function initialValues(candidate) {
  const discovered = candidate.discoveredSpecifications;
  return {
    ...Object.fromEntries(editableFields.map(([name]) => [name, candidate[name] || ''])),
    discoveredSpecifications: typeof discovered === 'string'
      ? discovered
      : discovered
        ? JSON.stringify(discovered, null, 2)
        : '',
  };
}

export default function ResearchCandidateCorrectionForm({
  candidate,
  runId,
  onSaved,
}) {
  const [values, setValues] = useState(() => initialValues(candidate));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function update(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    let discoveredSpecifications = values.discoveredSpecifications.trim();
    const originalSpecifications = candidate.discoveredSpecifications;
    const originalSpecificationsText = typeof originalSpecifications === 'string'
      ? originalSpecifications
      : originalSpecifications
        ? JSON.stringify(originalSpecifications, null, 2)
        : '';
    const payload = Object.fromEntries(editableFields
      .filter(([name]) => values[name].trim() !== String(candidate[name] || ''))
      .map(([name]) => [name, values[name].trim() || null]));
    if (values.discoveredSpecifications !== originalSpecificationsText) {
      if (discoveredSpecifications) {
      try {
        discoveredSpecifications = JSON.parse(discoveredSpecifications);
      } catch {
        discoveredSpecifications = values.discoveredSpecifications.trim();
      }
      } else {
        discoveredSpecifications = null;
      }
      payload.discoveredSpecifications = discoveredSpecifications;
    }
    if (!Object.keys(payload).length) {
      setSaving(false);
      setError('Make a correction before saving.');
      return;
    }
    try {
      const updated = await updateResearchCandidate(runId, candidate._id, payload);
      onSaved(updated);
    } catch (saveError) {
      setError(saveError.message || 'Candidate corrections could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="research-candidate-edit" onSubmit={submit}>
      <div className="research-candidate-edit__grid">
        {editableFields.map(([name, label]) => (
          <label className="field" key={name}>
            <span>{label}</span>
            <input
              onChange={(event) => update(name, event.target.value)}
              required={name === 'productTitle' || name === 'productUrl'}
              type={name.endsWith('Url') ? 'url' : 'text'}
              value={values[name]}
            />
          </label>
        ))}
        <label className="field research-candidate-edit__wide">
          <span>Product specifications / extracted data</span>
          <textarea
            onChange={(event) => update('discoveredSpecifications', event.target.value)}
            rows="4"
            value={values.discoveredSpecifications}
          />
        </label>
      </div>
      <p className="field-hint">
        Saved corrections are protected from automatic overwrites. Changing candidate data
        invalidates the current automated assessment and requires fresh evidence review.
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <Button disabled={saving} type="submit" variant="secondary">
          {saving ? 'Saving corrections…' : 'Save corrections'}
        </Button>
      </div>
    </form>
  );
}
