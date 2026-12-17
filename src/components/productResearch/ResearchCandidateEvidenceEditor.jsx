import { useEffect, useState } from 'react';
import Button from '../ui/Button.jsx';
import { submitCandidateAssessments } from '../../services/productResearchService.js';

function displayValue(value) {
  if (value === undefined || value === null || value === '') return '';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function initialEntries(candidate, requirements) {
  const existing = candidate.automaticAssessment?.specificationAssessments || [];
  return Object.fromEntries(requirements.map((requirement) => {
    const assessment = existing.find((entry) =>
      String(entry.requirementId) === String(requirement._id));
    const components = Object.fromEntries((requirement.components || []).map((component) => {
      const assessed = assessment?.candidateComponents?.find((entry) =>
        entry.name === component.name);
      return [component.name, displayValue(assessed?.value)];
    }));
    return [String(requirement._id), {
      value: displayValue(assessment?.candidateValue),
      components,
      evidence: assessment?.evidence || '',
      evidenceUrl: assessment?.evidenceUrl || candidate.pageInspection?.finalUrl || candidate.productUrl,
    }];
  }));
}

function typedValue(value, type) {
  const text = value.trim();
  if (!text) return undefined;
  if (type === 'number') {
    const number = Number(text);
    return Number.isFinite(number) ? number : undefined;
  }
  if (type === 'boolean') {
    if (text.toLowerCase() === 'true') return true;
    if (text.toLowerCase() === 'false') return false;
    return undefined;
  }
  if (type === 'range') {
    try {
      const parsed = JSON.parse(text);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed
        : undefined;
    } catch {
      return undefined;
    }
  }
  if (type === 'categorical' && text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      return Array.isArray(parsed) ? parsed : text;
    } catch {
      return text;
    }
  }
  return text;
}

export default function ResearchCandidateEvidenceEditor({
  candidate,
  requirements,
  runId,
  onSaved,
}) {
  const [entries, setEntries] = useState(() => initialEntries(candidate, requirements));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setEntries(initialEntries(candidate, requirements));
  }, [candidate, requirements]);

  function update(requirementId, field, value, componentName) {
    setEntries((current) => ({
      ...current,
      [requirementId]: {
        ...current[requirementId],
        ...(componentName
          ? {
            components: {
              ...current[requirementId].components,
              [componentName]: value,
            },
          }
          : { [field]: value }),
      },
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const specificationAssessments = requirements.map((requirement) => {
        const entry = entries[String(requirement._id)] || {};
        const assessment = {
          requirementId: requirement._id,
          candidateValueType: requirement.type,
          evidence: entry.evidence || '',
          evidenceUrl: entry.evidenceUrl || '',
        };
        if (['dimension', 'compound'].includes(requirement.type)) {
          assessment.candidateComponents = (requirement.components || [])
            .flatMap((component) => {
              const value = typedValue(entry.components?.[component.name] || '', component.valueType);
              return value === undefined
                ? []
                : [{
                  name: component.name,
                  valueType: component.valueType,
                  value,
                  ...(component.unit ? { unit: component.unit } : {}),
                }];
            });
        } else {
          const value = typedValue(entry.value || '', requirement.type);
          if (value !== undefined) assessment.candidateValue = value;
          if (requirement.unit) assessment.candidateUnit = requirement.unit;
        }
        return assessment;
      });
      const updated = await submitCandidateAssessments(runId, candidate._id, {
        specificationAssessments,
        notes: 'Staff reviewed candidate values and source evidence.',
      });
      onSaved(updated);
    } catch (saveError) {
      setError(saveError.message || 'Evidence assessments could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="research-candidate-evidence" onSubmit={submit}>
      <p className="field-hint">
        Enter values exactly as supported by the linked source. Numeric units must match the
        catalogue requirement; incomplete or ambiguous rows remain unverified.
      </p>
      {requirements.map((requirement) => {
        const requirementId = String(requirement._id);
        const entry = entries[requirementId] || {};
        const compound = ['dimension', 'compound'].includes(requirement.type);
        return (
          <fieldset className="research-candidate-evidence__row" key={requirementId}>
            <legend>{requirement.name}</legend>
            <small>
              {requirement.type} · required value {displayValue(requirement.structuredValue) || 'components'}
              {requirement.unit ? ` ${requirement.unit}` : ''}
            </small>
            {compound ? (
              <div className="research-candidate-edit__grid">
                {(requirement.components || []).map((component) => (
                  <label className="field" key={component.name}>
                    <span>{component.name}{component.unit ? ` (${component.unit})` : ''}</span>
                    <input
                      onChange={(event) => update(
                        requirementId,
                        'components',
                        event.target.value,
                        component.name,
                      )}
                      value={entry.components?.[component.name] || ''}
                    />
                  </label>
                ))}
              </div>
            ) : (
              <label className="field">
                <span>Observed value</span>
                <input
                  onChange={(event) => update(requirementId, 'value', event.target.value)}
                  placeholder={requirement.type === 'range' ? '{"minimum": 1, "maximum": 2}' : ''}
                  value={entry.value || ''}
                />
              </label>
            )}
            <label className="field">
              <span>Evidence excerpt</span>
              <textarea
                onChange={(event) => update(requirementId, 'evidence', event.target.value)}
                rows="2"
                value={entry.evidence || ''}
              />
            </label>
            <label className="field">
              <span>Evidence URL</span>
              <input
                onChange={(event) => update(requirementId, 'evidenceUrl', event.target.value)}
                type="url"
                value={entry.evidenceUrl || ''}
              />
            </label>
          </fieldset>
        );
      })}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <Button disabled={saving} type="submit" variant="secondary">
          {saving ? 'Saving assessments…' : 'Save evidence assessments'}
        </Button>
      </div>
    </form>
  );
}
