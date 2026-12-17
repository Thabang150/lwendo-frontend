import { useState } from 'react';
import { AlertTriangle, FileSpreadsheet } from 'lucide-react';
import SpecificationRequirementsEditor from './SpecificationRequirementsEditor.jsx';
import Button from '../ui/Button.jsx';
import { formatSourceValue } from '../../utils/productResearch.js';

const editableSourceFields = [
  'productCode',
  'originalCatalogueListNumber',
  'originalCategory',
  'originalProductDescription',
  'originalQuantity',
  'originalQuantityUnit',
  'originalImageUrl',
  'originalCataloguePrice',
  'originalSourceSpecification',
  'originalSourceNotes',
];

function valueForInput(value) {
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value : formatSourceValue(value);
}

function numberValue(value) {
  if (typeof value !== 'string' || value.trim() === '') return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}

function normalizeValue(value, type) {
  if (type === 'number') return numberValue(value);
  if (type === 'range' && value && typeof value === 'object') {
    return {
      ...value,
      ...(value.minimum !== undefined ? { minimum: numberValue(value.minimum) } : {}),
      ...(value.maximum !== undefined ? { maximum: numberValue(value.maximum) } : {}),
    };
  }
  if (type === 'categorical' && typeof value === 'string' && value.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
  }
  return value;
}

function normalizeTolerance(tolerance) {
  if (!tolerance) return undefined;
  const normalized = { ...tolerance };
  if (normalized.absolute !== undefined) normalized.absolute = numberValue(normalized.absolute);
  if (normalized.relativePercent !== undefined) {
    normalized.relativePercent = numberValue(normalized.relativePercent);
  }
  return normalized;
}

function normalizeRequirement(requirement) {
  return {
    ...(requirement._id ? { _id: requirement._id } : {}),
    ...(requirement.sourceColumnNumber
      ? { sourceColumnNumber: requirement.sourceColumnNumber }
      : {}),
    name: requirement.name,
    type: requirement.type,
    structuredValue: normalizeValue(requirement.structuredValue, requirement.type),
    unit: requirement.unit,
    originalUnit: requirement.originalUnit,
    components: (requirement.components || []).map((component) => ({
      ...component,
      value: normalizeValue(component.value, component.valueType),
      permittedTolerance: normalizeTolerance(component.permittedTolerance),
    })),
    permittedTolerance: normalizeTolerance(requirement.permittedTolerance),
    isMandatory: requirement.isMandatory,
    extractionStatus: requirement.extractionStatus,
  };
}

function sessionAwareError(error) {
  if (error.status === 401) {
    return 'Your staff session has expired. Sign in again, then reopen this preview.';
  }
  if (error.status === 403) {
    return 'This edit was not authorized. Refresh your staff session and try again.';
  }
  return error.message || 'The preview row could not be saved.';
}

export default function ImportRowEditor({ row, onClose, onSave, saving = false }) {
  const [values, setValues] = useState(() => Object.fromEntries(
    editableSourceFields.map((field) => [field, valueForInput(row[field])]),
  ));
  const [dirtyFields, setDirtyFields] = useState(() => new Set());
  const [requirements, setRequirements] = useState(row.specificationRequirements || []);
  const [requirementsChanged, setRequirementsChanged] = useState(false);
  const [error, setError] = useState('');

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setDirtyFields((current) => new Set([...current, field]));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    const payload = Object.fromEntries(
      [...dirtyFields].map((field) => [field, values[field]]),
    );
    if (requirementsChanged) {
      payload.specificationRequirements = requirements.map(normalizeRequirement);
    }
    if (Object.keys(payload).length === 0) {
      onClose();
      return;
    }
    try {
      await onSave(payload);
      onClose();
    } catch (saveError) {
      setError(sessionAwareError(saveError));
    }
  }

  return (
    <form className="research-row-editor form-stack" onSubmit={submit}>
      <div className="research-source-note">
        <FileSpreadsheet size={16} />
        <span>
          Source values below are retained separately in the imported row. Any
          correction here does not alter that raw source record.
        </span>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {row.warnings?.length > 0 && (
        <div className="research-row-warnings" role="status">
          <strong>Backend validation warnings</strong>
          <ul>
            {row.warnings.map((warning, index) => (
              <li key={`${warning.code || 'warning'}-${index}`}>
                {warning.message || warning.code || 'Review this source row.'}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="research-row-editor__source">
        <span><strong>Worksheet</strong>{row.worksheet || 'CSV'}</span>
        <span><strong>Source row</strong>{row.rowNumber ?? '—'}</span>
        <span><strong>Cell range</strong>{row.sourceLocation?.cellRange || '—'}</span>
      </div>

      <div className="form-grid form-grid--two">
        <label className="field">
          <span>Product code</span>
          <input onChange={(event) => updateField('productCode', event.target.value)} value={values.productCode} />
        </label>
        <label className="field">
          <span>Catalogue/list number</span>
          <input
            onChange={(event) => updateField('originalCatalogueListNumber', event.target.value)}
            value={values.originalCatalogueListNumber}
          />
        </label>
        <label className="field field--full">
          <span>Product description</span>
          <textarea
            onChange={(event) => updateField('originalProductDescription', event.target.value)}
            rows="2"
            value={values.originalProductDescription}
          />
        </label>
        <label className="field">
          <span>Category / group</span>
          <input onChange={(event) => updateField('originalCategory', event.target.value)} value={values.originalCategory} />
        </label>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Original quantity</span>
            <input
              onChange={(event) => updateField('originalQuantity', event.target.value)}
              value={values.originalQuantity}
            />
          </label>
          <label className="field">
            <span>Quantity unit</span>
            <input
              onChange={(event) => updateField('originalQuantityUnit', event.target.value)}
              value={values.originalQuantityUnit}
            />
          </label>
        </div>
        <label className="field field--full">
          <span>Notes</span>
          <textarea
            onChange={(event) => updateField('originalSourceNotes', event.target.value)}
            rows="2"
            value={values.originalSourceNotes}
          />
        </label>
        <label className="field">
          <span>Image URL</span>
          <input
            onChange={(event) => updateField('originalImageUrl', event.target.value)}
            value={values.originalImageUrl}
          />
        </label>
        <label className="field">
          <span>Price (ZAR)</span>
          <input
            onChange={(event) => updateField('originalCataloguePrice', event.target.value)}
            value={values.originalCataloguePrice}
          />
        </label>
        <label className="field field--full">
          <span>Source specification</span>
          <textarea
            onChange={(event) => updateField('originalSourceSpecification', event.target.value)}
            rows="2"
            value={values.originalSourceSpecification}
          />
        </label>
      </div>

      <section className="research-original-specs">
        <h3>Original specification data</h3>
        {row.specificationSourceCells?.length ? (
          <div className="research-original-spec-columns">
            {row.specificationSourceCells.map((cell) => (
              <div key={cell.cellRange}>
                <strong>{cell.header || `Column ${cell.columnNumber}`}</strong>
                <span>{formatSourceValue(cell.value)}</span>
                <small>{row.worksheet || 'CSV'} · row {row.rowNumber} · {cell.cellRange}</small>
              </div>
            ))}
          </div>
        ) : (
          <p className="field-hint">No non-empty specification cells were supplied.</p>
        )}
        {row.specificationImportMode === 'legacy' && row.originalSpecificationText && (
          <p className="field-hint">
            Legacy source specification text: {row.originalSpecificationText}
          </p>
        )}
      </section>

      <section className="research-original-row">
        <h3>Original source cells</h3>
        <div className="table-scroll">
          <table className="data-table research-source-table">
            <thead>
              <tr><th>Column</th><th>Header</th><th>Original value</th></tr>
            </thead>
            <tbody>
              {(row.originalSourceRow?.cells || []).map((cell) => (
                <tr key={cell.columnNumber}>
                  <td>{cell.columnNumber}</td>
                  <td>{cell.header || `Column ${cell.columnNumber}`}</td>
                  <td><span className="research-source-value">{formatSourceValue(cell.value)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="research-requirements">
        <div className="research-requirements__heading">
          <div>
            <h3>Structured specifications</h3>
            <p>Extraction is not verification. Resolve uncertain values before confirming.</p>
          </div>
          {(row.warnings || []).some((warning) => warning.code === 'specification_requires_review') && (
            <span className="research-warning-inline"><AlertTriangle size={14} /> Review needed</span>
          )}
        </div>
        <SpecificationRequirementsEditor
          allowManualRequirements
          onChange={(next) => {
            setRequirements(next);
            setRequirementsChanged(true);
          }}
          requirements={requirements}
          sourceCells={row.specificationSourceCells || []}
          sourceContext={{
            ...(row.sourceLocation?.sourceFileId
              ? { sourceFileId: row.sourceLocation.sourceFileId }
              : {}),
            worksheet: row.worksheet,
            rowNumber: row.rowNumber,
          }}
        />
      </section>

      <div className="form-actions">
        <Button onClick={onClose} variant="secondary">Cancel</Button>
        <Button disabled={saving} type="submit">
          {saving ? 'Saving changes…' : 'Save preview row'}
        </Button>
      </div>
    </form>
  );
}
