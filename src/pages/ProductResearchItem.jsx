import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import SpecificationRequirementsEditor from '../components/productResearch/SpecificationRequirementsEditor.jsx';
import ProductSearchLinks from '../components/productResearch/ProductSearchLinks.jsx';
import ResearchCandidateCapture from '../components/productResearch/ResearchCandidateCapture.jsx';
import ResearchCandidateCorrectionForm from '../components/productResearch/ResearchCandidateCorrectionForm.jsx';
import ResearchCandidateEvidenceEditor from '../components/productResearch/ResearchCandidateEvidenceEditor.jsx';
import ResearchCandidatePriceForm from '../components/productResearch/ResearchCandidatePriceForm.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import {
  getResearchItem,
  getResearchItemSearches,
  getResearchItemSearchAttempts,
  getResearchCandidates,
  getCandidatePrices,
  createResearchItemJob,
  decideResearchRecommendation,
  getSpecificationRequirements,
  deleteResearchItem,
  updateSpecificationRequirements,
  verifySpecificationExtraction,
} from '../services/productResearchService.js';
import {
  formatCatalogueType,
  formatSourceValue,
  formatSpecificationValue,
  getCandidateQualificationStatus,
  getCandidateRequirementStatus,
  getRequirementStatus,
} from '../utils/productResearch.js';
import { formatDate } from '../utils/formatters.js';

async function loadItem({ runId, itemId }) {
  const [item, requirements, searchDiscovery, searchAttempts, candidates] = await Promise.all([
    getResearchItem(runId, itemId),
    getSpecificationRequirements(runId, itemId),
    getResearchItemSearches(runId, itemId),
    getResearchItemSearchAttempts(runId, itemId),
    getResearchCandidates(runId, itemId),
  ]);
  const candidatesWithPrices = await Promise.all(candidates.map(async (candidate) => {
    try {
      return {
        ...candidate,
        prices: await getCandidatePrices(runId, candidate._id),
        pricesError: '',
      };
    } catch (error) {
      return {
        ...candidate,
        prices: [],
        pricesError: error.message || 'Price observations could not be loaded.',
      };
    }
  }));
  return {
    item,
    requirements: Array.isArray(requirements) ? requirements : [],
    searchDiscovery,
    searchAttempts: Array.isArray(searchAttempts) ? searchAttempts : [],
    candidates: candidatesWithPrices,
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

function formatSearchAttemptUsage(attempt) {
  if (attempt.providerUsage?.unit === 'credits') {
    const credits = attempt.providerUsage.actual ??
      attempt.providerUsage.estimated ??
      0;
    const source = attempt.providerUsage.source === 'provider'
      ? 'provider reported'
      : 'estimated';
    return `${credits} Tavily credit${credits === 1 ? '' : 's'} ${source}`;
  }
  return `$${Number(attempt.estimatedCost?.amount || 0).toFixed(3)} estimated`;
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
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureQuery, setCaptureQuery] = useState('');
  const [candidateFeedback, setCandidateFeedback] = useState(null);
  const [researchingAgain, setResearchingAgain] = useState(false);
  const [recommendationAction, setRecommendationAction] = useState('accept');
  const [recommendationCandidateId, setRecommendationCandidateId] = useState('');
  const [recommendationNotes, setRecommendationNotes] = useState('');
  const [savingRecommendation, setSavingRecommendation] = useState(false);
  const [recommendationError, setRecommendationError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const notify = useToast();
  const item = itemResult.data?.item;
  const requirementsForResearch = itemResult.data?.requirements || [];
  const searchDiscovery = itemResult.data?.searchDiscovery;
  const searchAttempts = itemResult.data?.searchAttempts || [];
  const candidates = itemResult.data?.candidates || [];
  const recommendation = item?.researchRecommendation || { status: 'no_candidate' };
  const candidateById = useMemo(() => new Map(
    candidates.map((candidate) => [String(candidate._id), candidate]),
  ), [candidates]);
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

  useEffect(() => {
    if (!['queued', 'researching'].includes(item?.researchStatus)) return undefined;
    const timer = window.setInterval(() => {
      void itemResult.refresh();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [item?.researchStatus, itemResult.refresh]);

  useEffect(() => {
    if (recommendation.recommendedCandidateId) {
      setRecommendationCandidateId(String(recommendation.recommendedCandidateId));
    }
  }, [recommendation.recommendedCandidateId]);

  async function rerunResearch() {
    setResearchingAgain(true);
    setError('');
    try {
      const result = await createResearchItemJob(runId, itemId);
      notify(result.outcome === 'already_active'
        ? 'This item is already being researched.'
        : 'Item research was queued. The page will refresh as persisted progress changes.');
      await itemResult.refresh();
    } catch (researchError) {
      setError(researchError.message || 'Research could not be queued for this item.');
    } finally {
      setResearchingAgain(false);
    }
  }

  async function saveRecommendationDecision(event) {
    event.preventDefault();
    setSavingRecommendation(true);
    setRecommendationError('');
    try {
      await decideResearchRecommendation(runId, itemId, {
        decision: recommendationAction,
        ...(recommendationAction !== 'reject' && recommendationCandidateId
          ? { candidateId: recommendationCandidateId }
          : {}),
        notes: recommendationNotes,
      });
      notify('Recommendation decision saved; no candidate was approved and no order was placed.');
      setRecommendationNotes('');
      await itemResult.refresh();
    } catch (decisionError) {
      setRecommendationError(
        decisionError.message || 'Recommendation decision could not be saved.',
      );
    } finally {
      setSavingRecommendation(false);
    }
  }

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

  function onCandidateSaved({ priceRecorded, priceError, priceCapturedAsNote }) {
    const message = priceError
      ? `Candidate saved, but its price observation failed: ${priceError}`
      : priceCapturedAsNote
        ? 'Candidate saved. Incomplete price details were retained as unranked listing notes.'
        : priceRecorded
          ? 'Candidate and price observation saved. The candidate remains unverified.'
          : 'Candidate saved. It remains unverified until every applicable requirement has evidence.';
    const tone = priceError ? 'error' : 'success';
    setCandidateFeedback({ message, tone });
    notify(message, tone === 'error' ? 'error' : undefined);
    void itemResult.refresh();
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
            <Button
              disabled={researchingAgain || item.researchStatus === 'researching' || item.researchStatus === 'queued'}
              onClick={rerunResearch}
              variant="secondary"
            >
              <RefreshCw size={15} /> {researchingAgain ? 'Queueing…' : 'Research again'}
            </Button>
          </div>
        )}
        description="Original catalogue information is read-only. Structured requirements can be reviewed and corrected."
        title={item.productCode || item.originalProductDescription || 'Research item'}
      />

      {item.researchStateMessage && (
        <p className="research-phase-note" role="status">
          {item.researchStateMessage}
          {item.researchStage && ` Current stage: ${formatCatalogueType(item.researchStage)}.`}
          {item.researchAttemptCount > 0 && ` Attempt ${item.researchAttemptCount}.`}
        </p>
      )}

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

      <section className="panel research-search-attempts-panel">
        <div className="panel__header">
          <div>
            <h2>Automated search activity</h2>
            <p>
              Queries, result sources, provider errors, and credit usage.
              Discovery results and source classifications are unverified; relevance is not technical compatibility.
            </p>
          </div>
          <span>{searchAttempts.length} recorded attempt{searchAttempts.length === 1 ? '' : 's'}</span>
        </div>
        {searchAttempts.length === 0 ? (
          <div className="research-preview-empty">
            No automated searches have run. Start an active category research job to discover listings.
          </div>
        ) : (
          <div className="research-search-attempt-list">
            {searchAttempts.map((attempt) => (
              <article className="research-search-attempt" key={attempt._id}>
                <header>
                  <strong>{attempt.query}</strong>
                  <span className={`research-search-attempt-status research-search-attempt-status--${attempt.status}`}>
                    {formatCatalogueType(attempt.status)}
                  </span>
                </header>
                <p>
                  {formatCatalogueType(attempt.providerName)} · {attempt.providerType} provider
                  {' · '}{attempt.resultCount || 0} result{attempt.resultCount === 1 ? '' : 's'}
                  {' · '}{formatSearchAttemptUsage(attempt)}
                  {' · '}{formatDate(attempt.startedAt)}
                </p>
                {attempt.errorMessage && <small role="status">{attempt.errorMessage}</small>}
                {attempt.retryAfterAt && (
                  <small role="status">Retry after {formatDate(attempt.retryAfterAt)}.</small>
                )}
                {attempt.results?.length > 0 && (
                  <ul>
                    {attempt.results.map((result, index) => (
                      <li key={`${attempt._id}-${index}`}>
                        <a href={result.url} rel="noreferrer noopener" target="_blank">
                          {result.title}
                        </a>
                        {result.domain && <span> · {result.domain}</span>}
                        {result.discoveryType && (
                          <span> · {formatCatalogueType(result.discoveryType)}</span>
                        )}
                        {result.snippet && <small>{result.snippet}</small>}
                        {result.candidate
                          ? <span> · unverified candidate</span>
                          : <span> · not saved as a product candidate</span>}
                        {result.deduplicated && <span> · duplicate listing</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel research-recommendation-panel">
        <div className="panel__header">
          <div>
            <h2>Recommendation and comparable prices</h2>
            <p>
              Exact recommendations use the authoritative evidence completeness check.
              Provisional coverage scores are not match or approval decisions.
            </p>
          </div>
          <span className={`research-extraction-status research-extraction-status--${
            recommendation.status === 'exact_match' ? 'verified' : 'pending'
          }`}>
            {formatCatalogueType(recommendation.status || 'no_candidate')}
          </span>
        </div>
        {recommendation.recommendedCandidateId &&
          candidateById.get(String(recommendation.recommendedCandidateId)) && (
            <p className="research-recommendation-highlight">
              Suggested: <strong>
                {candidateById.get(String(recommendation.recommendedCandidateId)).productTitle}
              </strong>
              {' · '}{recommendation.matchedMandatoryRequirementCount || 0}/
              {recommendation.mandatoryRequirementCount || 0} mandatory specifications evidenced
              {' · '}{recommendation.evidenceScore || 0}% evidence coverage
            </p>
          )}
        {recommendation.rationale && (
          <p className="research-phase-note">{recommendation.rationale}</p>
        )}
        {recommendation.candidateAssessments?.length > 0 && (
          <details className="research-candidate-edit-disclosure">
            <summary>Transparent assessment factors</summary>
            <div className="research-candidate-prices">
              {recommendation.candidateAssessments.map((assessment) => (
                <div key={assessment.candidateId}>
                  <span>
                    <strong>
                      {candidateById.get(assessment.candidateId)?.productTitle ||
                        'Research candidate'}
                    </strong>
                    {' · '}{formatCatalogueType(assessment.qualification)}
                    {' · '}{assessment.matchedMandatoryRequirementCount}/
                    {assessment.mandatoryRequirementCount} mandatory requirements evidenced
                    {' · '}{assessment.evidenceCoveragePercent}% evidence coverage
                    {' · '}{assessment.supportedRequirementCount} requirement(s) with cited evidence
                    {' · freshness '}{formatCatalogueType(assessment.sourceFreshness)}
                    {assessment.sourceHostMatchesSupplierWebsite
                      ? ' · source host matches supplied supplier website'
                      : ''}
                    {assessment.supplierRecordLinked ? ' · linked Supplier record' : ''}
                    {' · source identity not independently verified'}
                  </span>
                  <span>
                    {assessment.evidenceSourceUrl
                      ? <a
                        href={assessment.evidenceSourceUrl}
                        rel="noreferrer noopener"
                        target="_blank"
                      >
                        Source {assessment.evidenceSourceHost
                          ? `(${assessment.evidenceSourceHost})`
                          : ''}
                      </a>
                      : 'No inspected source page'}
                    {' · '}
                    {assessment.priceEligible
                      ? 'Eligible for exact-match-only price comparison'
                      : 'Excluded from price ranking'}
                  </span>
                </div>
              ))}
            </div>
          </details>
        )}
        {recommendation.priceWinners?.length > 0 && (
          <div className="research-candidate-prices">
            <strong>Lowest comparable exact-match prices by currency and unit</strong>
            {recommendation.priceWinners.map((price) => (
              <div key={`${price.comparisonGroup}-${price.candidateId}`}>
                <span>
                  {candidateById.get(price.candidateId)?.productTitle || 'Exact-match candidate'}
                  {' · '}{price.currency} {Number(price.extendedCost).toFixed(2)}
                  {' for '}{price.quantity} {price.unit}
                  {' · checked '}{formatDate(price.checkedAt)}
                </span>
                <span>Rank 1 · delivery treatment known</span>
              </div>
            ))}
          </div>
        )}
        {recommendation.priceRankings?.length > 0 && (
          <div className="research-candidate-prices">
            <strong>Comparable price rankings (exact matches only)</strong>
            {recommendation.priceRankings.map((price) => (
              <div key={`${price.priceId}-${price.rank}`}>
                <span>
                  {candidateById.get(price.candidateId)?.productTitle || 'Exact-match candidate'}
                  {' · '}{price.currency} {Number(price.extendedCost).toFixed(2)}
                  {' · rank '}{price.rank} within {price.comparisonGroup}
                </span>
                <span>Checked {formatDate(price.checkedAt)}</span>
              </div>
            ))}
          </div>
        )}
        {recommendation.manualDecision && (
          <p className="field-hint">
            Staff decision: {formatCatalogueType(recommendation.manualDecision.decision)}
            {recommendation.manualDecisionStale ? ' · specifications changed since this decision' : ''}
            {recommendation.manualDecision.notes ? ` · ${recommendation.manualDecision.notes}` : ''}
          </p>
        )}
        {candidates.length > 0 && (
          <form className="research-recommendation-decision" onSubmit={saveRecommendationDecision}>
            <label className="field">
              <span>Candidate choice</span>
              <select
                onChange={(event) => setRecommendationCandidateId(event.target.value)}
                value={recommendationCandidateId}
              >
                <option value="">Select a candidate</option>
                {candidates.map((candidate) => (
                  <option key={candidate._id} value={candidate._id}>
                    {candidate.productTitle} · {getCandidateQualificationStatus(candidate).label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Decision</span>
              <select
                onChange={(event) => setRecommendationAction(event.target.value)}
                value={recommendationAction}
              >
                <option value="accept">Accept selected suggestion</option>
                <option value="change">Change to selected candidate</option>
                <option value="override">Override recommendation</option>
                <option value="reject">Reject recommendation</option>
              </select>
            </label>
            <label className="field research-recommendation-decision__notes">
              <span>Decision notes *</span>
              <textarea
                onChange={(event) => setRecommendationNotes(event.target.value)}
                required
                rows="2"
                value={recommendationNotes}
              />
            </label>
            {recommendationError && <p className="form-error" role="alert">{recommendationError}</p>}
            <Button
              disabled={savingRecommendation || (
                recommendationAction !== 'reject' && !recommendationCandidateId
              )}
              type="submit"
              variant="secondary"
            >
              {savingRecommendation ? 'Saving decision…' : 'Save staff decision'}
            </Button>
            <p className="field-hint">
              This records a research decision only. Exact-match approval remains a separate
              human review; provisional selections can never enter price rankings.
            </p>
          </form>
        )}
      </section>

      <section className="panel research-discovery-panel">
        <div className="panel__header">
          <div>
            <h2>Product discovery</h2>
            <p>
              Active category jobs run configured search providers automatically.
              These search links and manual capture remain available as a fallback;
              search results are not specification verification.
            </p>
          </div>
          <Button
            onClick={() => {
              setCaptureQuery(searchDiscovery?.searches?.[0]?.query || '');
              setCandidateFeedback(null);
              setCaptureOpen(true);
            }}
          >
            <Plus size={16} /> Capture listing
          </Button>
        </div>
        {searchDiscovery?.warnings?.map((warning) => (
          <p className="field-hint research-discovery-warning" key={warning} role="status">
            {warning}
          </p>
        ))}
        <ProductSearchLinks
          onCapture={(query) => {
            setCaptureQuery(query);
            setCandidateFeedback(null);
            setCaptureOpen(true);
          }}
          searches={searchDiscovery?.searches || []}
        />
        {candidateFeedback && (
          <p
            className={candidateFeedback.tone === 'error' ? 'form-error' : 'field-hint'}
            role={candidateFeedback.tone === 'error' ? 'alert' : 'status'}
          >
            {candidateFeedback.message}
          </p>
        )}

        <div className="research-candidate-list">
          <h3>Product candidates <span>{candidates.length}</span></h3>
          {candidates.length === 0 ? (
            <div className="research-preview-empty">
              No product listings have been discovered or captured for this catalogue item.
            </div>
          ) : candidates.map((candidate) => {
            const qualification = getCandidateQualificationStatus(candidate);
            const candidateSource = candidate.sourceInformation || {};
            const listedPriceCapture = candidateSource.priceAsListed;
            const hasRecordedPriceCapture = listedPriceCapture &&
              candidate.prices?.some((price) =>
                Number(price.listedPrice) === Number(listedPriceCapture.value) &&
                price.currency === listedPriceCapture.currency &&
                price.priceBasis === listedPriceCapture.priceBasis);
            return (
              <article className="research-candidate-card" key={candidate._id}>
                <header>
                  <div>
                    <h4>
                      <a href={candidate.productUrl} rel="noreferrer noopener" target="_blank">
                        {candidate.productTitle}
                      </a>
                    </h4>
                    <p>
                      {[candidate.supplierNameSnapshot, candidate.brand, candidate.model]
                        .filter(Boolean).join(' · ') || 'Supplier, brand, or model not supplied'}
                    </p>
                  </div>
                  <span className={`research-extraction-status research-extraction-status--${qualification.tone}`}>
                    {qualification.label}
                  </span>
                </header>
                <div className="research-candidate-meta">
                  <span>
                    <strong>Human review:</strong>{' '}
                    {formatCatalogueType(candidate.humanReview?.status || 'pending')}
                  </span>
                  <span>
                    <strong>Source:</strong>{' '}
                    {formatCatalogueType(candidateSource.researchSource || 'other')}
                  </span>
                  <span>
                    <strong>Researched:</strong>{' '}
                    {formatDate(candidateSource.researchedAt || candidate.createdAt)}
                  </span>
                  {candidateSource.searchQuery && (
                    <span><strong>Search query:</strong> {candidateSource.searchQuery}</span>
                  )}
                  {candidate.manufacturerReference && (
                    <span><strong>Part number:</strong> {candidate.manufacturerReference}</span>
                  )}
                  {candidate.imageUrl && (
                    <span>
                      <strong>Image:</strong>{' '}
                      <a href={candidate.imageUrl} rel="noreferrer noopener" target="_blank">
                        Open image
                      </a>
                    </span>
                  )}
                </div>
                {candidate.productDescription && (
                  <p className="research-candidate-description">{candidate.productDescription}</p>
                )}
                <div className="research-page-inspection">
                  <strong>Product-page inspection:</strong>{' '}
                  {formatCatalogueType(candidate.pageInspection?.status || 'not_attempted')}
                  {candidate.pageInspection?.inspectedAt &&
                    ` · ${formatDate(candidate.pageInspection.inspectedAt)}`}
                  {candidate.pageInspection?.errorMessage && (
                    <small role="status">{candidate.pageInspection.errorMessage}</small>
                  )}
                  {candidate.pageInspection?.extractedSpecifications?.length > 0 && (
                    <ul>
                      {candidate.pageInspection.extractedSpecifications.map((specification, index) => (
                        <li key={`${specification.name}-${index}`}>
                          <span>{specification.name}: {formatSourceValue(specification.value)}</span>
                          <a
                            href={specification.evidenceUrl}
                            rel="noreferrer noopener"
                            target="_blank"
                          >
                            Source evidence
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {candidate.datasheetUrl && (
                    <a href={candidate.datasheetUrl} rel="noreferrer noopener" target="_blank">
                      Open linked datasheet
                    </a>
                  )}
                  {(candidate.pageInspection?.attempts || []).length > 0 && (
                    <small>
                      {candidate.pageInspection.attempts.length} inspection attempt(s) retained.
                    </small>
                  )}
                </div>
                {candidate.discoveredSpecifications && (
                  <p className="research-candidate-description">
                    <strong>Listing specifications — unverified:</strong>{' '}
                    {formatSourceValue(candidate.discoveredSpecifications)}
                  </p>
                )}
                <div className="research-candidate-requirements">
                  <strong>Catalogue requirement checks</strong>
                  {requirementsForResearch.length === 0 ? (
                    <p>No specifications supplied; this candidate cannot be an exact match.</p>
                  ) : requirementsForResearch.map((requirement) => {
                    const check = getCandidateRequirementStatus(candidate, requirement._id);
                    return (
                      <div className="research-candidate-requirement" key={requirement._id}>
                        <span>
                          {requirement.name}: {formatSpecificationValue(requirement)}
                        </span>
                        <span className={`research-extraction-status research-extraction-status--${check.tone}`}>
                          {check.label}
                        </span>
                        {check.assessment?.evidence && (
                          <small>{check.assessment.evidence}</small>
                        )}
                        {check.assessment?.evidenceUrl && (
                          <a
                            href={check.assessment.evidenceUrl}
                            rel="noreferrer noopener"
                            target="_blank"
                          >
                            Open evidence
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
                {candidate.pricesError && (
                  <p className="form-error" role="alert">
                    Price observations could not be loaded: {candidate.pricesError}
                  </p>
                )}
                {candidate.prices?.length > 0 && (
                  <div className="research-candidate-prices">
                    <strong>Recorded price observations · current ranking status shown when comparable</strong>
                    {candidate.prices.map((price) => (
                      <div key={price._id}>
                        <span>
                          {price.currency} {price.listedPrice} · {price.priceBasis}
                          {' · VAT '}
                          {formatCatalogueType(price.vatStatus)}
                          {' · checked '}
                          {formatDate(price.checkedAt)}
                          {recommendation.priceRankings?.find((rank) =>
                            rank.priceId === String(price._id)) &&
                            ` · rank ${recommendation.priceRankings.find((rank) =>
                              rank.priceId === String(price._id)).rank}`}
                        </span>
                        <a href={price.sourceUrl} rel="noreferrer noopener" target="_blank">
                          Source
                        </a>
                      </div>
                    ))}
                  </div>
                )}
                <details className="research-candidate-edit-disclosure">
                  <summary>Record or refresh price</summary>
                  <ResearchCandidatePriceForm
                    candidate={candidate}
                    onSaved={() => {
                      notify('Price observation saved. Only comparable exact matches are ranked.');
                      void itemResult.refresh();
                    }}
                    runId={runId}
                  />
                </details>
                {listedPriceCapture && (
                  <p className="field-hint">
                    Price as displayed in listing:{' '}
                    {formatSourceValue(listedPriceCapture)}
                    {!hasRecordedPriceCapture &&
                      ' — not recorded as a structured price observation'}
                  </p>
                )}
                {candidate.humanReview?.status === 'pending' && (
                  <>
                    <details className="research-candidate-edit-disclosure">
                      <summary>Correct candidate details</summary>
                      <ResearchCandidateCorrectionForm
                        candidate={candidate}
                        onSaved={() => {
                          notify('Candidate corrections saved. Re-run research to refresh page evidence.');
                          void itemResult.refresh();
                        }}
                        runId={runId}
                      />
                    </details>
                    <details className="research-candidate-edit-disclosure">
                      <summary>Review specification evidence</summary>
                      <ResearchCandidateEvidenceEditor
                        candidate={candidate}
                        onSaved={() => {
                          notify('Evidence assessments saved. Candidate approval remains separate.');
                          void itemResult.refresh();
                        }}
                        requirements={requirementsForResearch}
                        runId={runId}
                      />
                    </details>
                  </>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {captureOpen && (
        <ResearchCandidateCapture
          initialQuery={captureQuery}
          itemId={itemId}
          onClose={() => setCaptureOpen(false)}
          onSaved={onCandidateSaved}
          runId={runId}
        />
      )}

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
