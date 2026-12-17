import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import SpecificationRequirementsEditor from '../components/productResearch/SpecificationRequirementsEditor.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import {
  getResearchItem,
  getSpecificationRequirements,
  deleteResearchItem,
  updateSpecificationRequirements,
  verifySpecificationExtraction,
} from '../services/productResearchService.js';
import {
  formatCatalogueType,
  formatSourceValue,
  formatSpecificationValue,
  getRequirementStatus,
} from '../utils/productResearch.js';
import { formatDate } from '../utils/formatters.js';

async function loadItem({ runId, itemId }) {
  const [item, requirements] = await Promise.all([
    getResearchItem(runId, itemId),
    getSpecificationRequirements(runId, itemId),
  ]);
  return {
    item,
    requirements: Array.isArray(requirements) ? requirements : [],
  };
}

function normalizeValue(value, type) {
  if (type === 'number' && typeof value === 'string' && value.trim() !== '') {
    const number = Number(value);
    return Number.isFinite(number) ? number : value;
  }
  if (type === 'range' && value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        ['minimum', 'maximum'].includes(key) && typeof entry === 'string'
          ? (Number.isFinite(Number(entry)) ? Number(entry) : entry)
          : entry,
      ]),
    );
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
  const normalizeNumber = (value) => {
    if (typeof value !== 'string') return value;
    const number = Number(value);
    return Number.isFinite(number) ? number : value;
  };
  return {
    ...tolerance,
    ...(tolerance.absolute !== undefined
      ? { absolute: normalizeNumber(tolerance.absolute) }
      : {}),
    ...(tolerance.relativePercent !== undefined
      ? { relativePercent: normalizeNumber(tolerance.relativePercent) }
      : {}),
  };
}

function normalizeRequirement(requirement) {
  return {
    ...(requirement._id ? { _id: requirement._id } : {}),
    name: requirement.name,
    type: requirement.type,
    originalSourceText: requirement.originalSourceText,
    originalSourceValue: requirement.originalSourceValue,
    sourceReference: requirement.sourceReference,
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
    ...(requirement.extractionStatus !== 'verified'
      ? { extractionStatus: requirement.extractionStatus }
      : {}),
  };
}

function SourceFact({ label, value }) {
  const isHttpUrl = typeof value === 'string' && /^https?:\/\//i.test(value);
  return (
    <div className="research-source-fact">
      <span>{label}</span>
      <strong>
        {isHttpUrl
          ? <a href={value} rel="noreferrer noopener" target="_blank">{value}</a>
          : formatSourceValue(value)}
      </strong>
    </div>
  );
}

function excelColumnName(number) {
  let result = '';
  let column = number;
  while (column > 0) {
    const remainder = (column - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    column = Math.floor((column - 1) / 26);
  }
  return result;
}

export default function ProductResearchItem() {
  const { runId, itemId } = useParams();
  const navigate = useNavigate();
  const itemResult = useResource(loadItem, { runId, itemId });
  const [requirements, setRequirements] = useState([]);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [confirmVerify, setConfirmVerify] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const notify = useToast();
  const item = itemResult.data?.item;
  const sourceCells = (item?.originalSourceRow?.cells || []).map((cell) => ({
    ...cell,
    cellRange: item.sourceLocation?.rowNumber
      ? `${excelColumnName(cell.columnNumber)}${item.sourceLocation.rowNumber}`
      : undefined,
  }));
  const sourceContext = item?.sourceLocation ? {
    ...(item.sourceLocation.sourceFileId
      ? { sourceFileId: item.sourceLocation.sourceFileId }
      : {}),
    ...(item.sourceLocation.worksheet
      ? { worksheet: item.sourceLocation.worksheet }
      : {}),
    ...(item.sourceLocation.rowNumber
      ? { rowNumber: item.sourceLocation.rowNumber }
      : {}),
  } : undefined;

  useEffect(() => {
    if (itemResult.data) setRequirements(itemResult.data.requirements);
  }, [itemResult.data]);

  const verificationReady = useMemo(
    () => requirements.length > 0 && requirements.every((requirement) =>
      ['extracted', 'verified'].includes(requirement.extractionStatus),
    ),
    [requirements],
  );

  async function saveRequirements(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateSpecificationRequirements(
        runId,
        itemId,
        requirements.map(normalizeRequirement),
      );
      await itemResult.refresh();
      setEditing(false);
      notify('Specification requirements saved.');
    } catch (saveError) {
      setError(
        saveError.status === 401
          ? 'Your staff session has expired. Sign in again, then retry.'
          : saveError.message || 'Specification requirements could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function verifyRequirements() {
    setVerifying(true);
    setError('');
    try {
      await verifySpecificationExtraction(runId, itemId);
      await itemResult.refresh();
      setConfirmVerify(false);
      notify('Specification extraction marked verified by you.');
    } catch (verifyError) {
      setError(
        verifyError.status === 401
          ? 'Your staff session has expired. Sign in again, then retry.'
          : verifyError.message || 'Specifications could not be verified.',
      );
      setConfirmVerify(false);
    } finally {
      setVerifying(false);
    }
  }

  async function removeItem() {
    setDeleting(true);
    setError('');
    try {
      await deleteResearchItem(runId, itemId);
      notify('Research item and associated candidates and price observations deleted.');
      navigate(`/product-research/${runId}`);
    } catch (deleteError) {
      setError(
        deleteError.status === 401
          ? 'Your staff session has expired. Sign in again, then retry deletion.'
          : deleteError.message || 'The research item could not be deleted.',
      );
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  if (itemResult.loading && !item) return <LoadingState label="Loading research item…" />;
  if (itemResult.error && !item) {
    return (
      <>
        <div className="research-back-link">
          <Link to={`/product-research/${runId}`}><ArrowLeft size={15} /> Back to research run</Link>
        </div>
        <ErrorState message={itemResult.error} onRetry={itemResult.refresh} />
      </>
    );
  }
  if (!item) return <ErrorState message="The research item was not returned by the backend." onRetry={itemResult.refresh} />;

  return (
    <>
      <div className="research-back-link">
        <Link to={`/product-research/${runId}`}><ArrowLeft size={15} /> Back to research run</Link>
      </div>
      <PageHeader
        action={(
          <div className="detail-actions">
            <span className={`status-badge status-badge--${item.researchStatus || 'draft'}`}>
              <span />{formatCatalogueType(item.researchStatus)}
            </span>
            <Button onClick={() => setConfirmDelete(true)} variant="danger">
              <Trash2 size={15} /> Delete item
            </Button>
          </div>
        )}
        description="Original catalogue information is read-only. Structured requirements can be reviewed and corrected."
        title={item.productCode || item.originalProductDescription || 'Research item'}
      />

      <section className="panel research-item-source-panel">
        <div className="panel__header">
          <div>
            <h2>Original catalogue values</h2>
            <p>Preserved as submitted in the source catalogue.</p>
          </div>
          <FileSpreadsheet aria-hidden="true" size={18} />
        </div>
        <div className="research-source-facts">
          <SourceFact label="Product code" value={item.productCode} />
          <SourceFact label="Catalogue / list number" value={item.originalCatalogueListNumber} />
          <SourceFact label="Category / group" value={item.originalCategory} />
          <SourceFact label="Original quantity" value={item.originalQuantity} />
          <SourceFact label="Quantity unit" value={item.originalQuantityUnit} />
          <SourceFact label="Catalogue-provided image URL · unverified" value={item.originalImageUrl} />
          <SourceFact label="Original catalogue price (ZAR)" value={item.originalCataloguePrice} />
          <SourceFact label="Source specification" value={item.originalSourceSpecification} />
          <SourceFact label="Source notes" value={item.originalSourceNotes} />
          <SourceFact
            label="Source location"
            value={[
              item.sourceLocation?.worksheet,
              item.sourceLocation?.rowNumber ? `row ${item.sourceLocation.rowNumber}` : null,
              item.sourceLocation?.cellRange,
            ].filter(Boolean).join(' · ') || null}
          />
          <div className="research-source-fact research-source-fact--wide">
            <span>Original product description</span>
            <strong>{formatSourceValue(item.originalProductDescription)}</strong>
          </div>
          {item.originalSpecificationText && (
            <div className="research-source-fact research-source-fact--wide">
              <span>Original specification text</span>
              <strong>{item.originalSpecificationText}</strong>
            </div>
          )}
        </div>
        {item.originalSourceRow?.cells?.length > 0 && (
          <div className="research-original-row">
            <h3>Original source cells</h3>
            <div className="table-scroll">
              <table className="data-table research-source-table">
                <thead><tr><th>Column</th><th>Header</th><th>Original value</th></tr></thead>
                <tbody>
                  {item.originalSourceRow.cells.map((cell) => (
                    <tr key={cell.columnNumber}>
                      <td>{cell.columnNumber}</td>
                      <td>{cell.header || `Column ${cell.columnNumber}`}</td>
                      <td><span className="research-source-value">{formatSourceValue(cell.value)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section className="panel research-item-specifications">
        <div className="panel__header">
          <div>
            <h2>Structured specification requirements</h2>
            <p>Extracted values are not verified until a reviewer explicitly verifies them.</p>
          </div>
          {!editing && (
            <div className="detail-actions">
              <Button
                disabled={!verificationReady}
                onClick={() => setConfirmVerify(true)}
                variant="secondary"
              >
                <ClipboardCheck size={16} /> Verify extraction
              </Button>
              <Button onClick={() => setEditing(true)} variant="secondary">Edit requirements</Button>
            </div>
          )}
        </div>

        {error && <div className="research-alert research-alert--error" role="alert">{error}</div>}
        {itemResult.error && (
          <div className="research-alert research-alert--error" role="alert">
            Could not refresh item data: {itemResult.error}
            <Button onClick={itemResult.refresh} size="small" variant="secondary">Refresh</Button>
          </div>
        )}

        {editing ? (
          <form className="research-item-spec-edit" onSubmit={saveRequirements}>
            <div className="research-source-note">
              Editing any verified requirement returns it to an unverified extracted state.
            </div>
            <SpecificationRequirementsEditor
              includeSourceColumnNumber={false}
              onChange={setRequirements}
              requirements={requirements}
              sourceCells={sourceCells}
              sourceContext={sourceContext}
            />
            <div className="form-actions">
              <Button
                disabled={saving}
                onClick={() => {
                  setRequirements(itemResult.data.requirements);
                  setEditing(false);
                  setError('');
                }}
                variant="secondary"
              >
                Cancel
              </Button>
              <Button disabled={saving} type="submit">
                {saving ? 'Saving…' : 'Save requirements'}
              </Button>
            </div>
          </form>
        ) : requirements.length ? (
          <div className="research-requirement-list">
            {requirements.map((requirement) => {
              const status = getRequirementStatus(requirement);
              return (
                <article className="research-requirement" key={requirement._id}>
                  <header>
                    <div>
                      <h3>{requirement.name}</h3>
                      <span className="research-requirement__meta">
                        {formatCatalogueType(requirement.type)}
                        {' · '}
                        {requirement.isMandatory === true
                          ? 'Mandatory'
                          : requirement.isMandatory === false
                            ? 'Optional'
                            : 'Classification unresolved'}
                      </span>
                    </div>
                    <span className={`research-extraction-status research-extraction-status--${status.tone}`}>
                      {status.label}
                    </span>
                  </header>
                  <p className="research-requirement__value">
                    {formatSpecificationValue(requirement)}
                  </p>
                  <div className="research-requirement__evidence">
                    <span><strong>Original text</strong>{' '}{requirement.originalSourceText || '—'}</span>
                    <span><strong>Source value</strong>{' '}{formatSourceValue(requirement.originalSourceValue)}</span>
                    <span>
                      <strong>Source location</strong>{' '}
                      {[
                        requirement.sourceReference?.documentSection,
                        requirement.sourceReference?.worksheet,
                        requirement.sourceReference?.rowNumber
                          ? `row ${requirement.sourceReference.rowNumber}`
                          : null,
                        requirement.sourceReference?.sourceColumnHeader,
                        requirement.sourceReference?.sourceColumnNumber
                          ? `column ${requirement.sourceReference.sourceColumnNumber}`
                          : null,
                        requirement.sourceReference?.cellRange,
                      ].filter(Boolean).join(' · ') || '—'}
                    </span>
                    {requirement.verifiedAt && (
                      <span><strong>Reviewed on</strong>{' '}{formatDate(requirement.verifiedAt)}</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="research-preview-empty">
            No structured specification requirements have been recorded for this item.
          </div>
        )}
      </section>

      {confirmVerify && (
        <Modal onClose={() => setConfirmVerify(false)} title="Verify specification extraction">
          <div className="research-verify-confirm">
            <p>
              Confirm that you have reviewed the structured requirements against
              the preserved original catalogue values. This records your staff
              identity and marks these requirements as verified; it does not
              verify supplier products or prices.
            </p>
            <div className="form-actions">
              <Button onClick={() => setConfirmVerify(false)} variant="secondary">Cancel</Button>
              <Button disabled={verifying} onClick={verifyRequirements}>
                <CheckCircle2 size={16} />
                {verifying ? 'Verifying…' : 'Confirm verification'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {confirmDelete && (
        <Modal onClose={() => !deleting && setConfirmDelete(false)} title="Delete research item">
          <div className="form-stack">
            <p>
              Permanently delete this catalogue item and its research candidates
              and price observations? Original canonical products, suppliers and
              procurement records will not be affected.
            </p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="form-actions">
              <Button disabled={deleting} onClick={() => setConfirmDelete(false)} variant="secondary">
                Cancel
              </Button>
              <Button disabled={deleting} onClick={removeItem} variant="danger">
                {deleting ? 'Deleting…' : 'Delete item'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
