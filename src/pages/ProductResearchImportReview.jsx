import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Pencil,
  Search,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import ImportRowEditor from '../components/productResearch/ImportRowEditor.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useResource } from '../hooks/useResource.js';
import {
  confirmCatalogueImport,
  getCatalogueImport,
  updateCatalogueImportRow,
} from '../services/productResearchService.js';
import {
  formatCatalogueType,
  formatSourceValue,
  getRowWarnings,
  isImportRowBlocked,
  rowNeedsAttention,
} from '../utils/productResearch.js';
import { formatDate } from '../utils/formatters.js';

const pageSize = 20;
const filters = ['all', 'included', 'excluded', 'attention'];

async function loadImport({ runId, importId }) {
  return getCatalogueImport(runId, importId);
}

function rowDescription(row) {
  return row.originalProductDescription || 'Description missing';
}

function rowIdentity(row) {
  if (row.productCode !== null && row.productCode !== undefined && row.productCode !== '') {
    return formatSourceValue(row.productCode);
  }
  if (
    row.originalCatalogueListNumber !== null &&
    row.originalCatalogueListNumber !== undefined &&
    row.originalCatalogueListNumber !== ''
  ) {
    return formatSourceValue(row.originalCatalogueListNumber);
  }
  return row.rowKey;
}

function sourceLink(value, label) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) {
    return formatSourceValue(value);
  }
  return (
    <a href={value} rel="noreferrer noopener" target="_blank" title={value}>
      {label}
    </a>
  );
}

function specificationCells(row) {
  const requirements = row.specificationRequirements || [];
  if (!requirements.length) {
    return (
      <span className="research-no-specifications">
        No specifications supplied — clarification required
      </span>
    );
  }
  return (
    <span className="research-spec-chip-list">
      {requirements.map((requirement, index) => (
        <span
          className={`research-spec-chip research-spec-chip--${requirement.extractionStatus || 'pending'}`}
          key={requirement._id || `${requirement.name}-${index}`}
          title={`${requirement.sourceReference?.sourceColumnHeader || requirement.name} · ${requirement.worksheet || row.worksheet || 'Worksheet'} row ${requirement.sourceReference?.rowNumber || row.rowNumber} · ${requirement.sourceReference?.cellRange || ''}`}
        >
          <strong>{requirement.sourceReference?.sourceColumnHeader || requirement.name}</strong>
          <span>{formatSourceValue(requirement.originalSourceText ?? requirement.structuredValue)}</span>
          <small>{requirement.extractionStatus === 'extracted'
            ? 'Extracted · unverified'
            : requirement.extractionStatus === 'requiring_review'
              ? 'Needs review'
              : requirement.extractionStatus || 'Pending'}
          </small>
        </span>
      ))}
    </span>
  );
}

function filterRows(rows, filter, query) {
  return rows.filter((row) => {
    if (filter === 'included' && !row.included) return false;
    if (filter === 'excluded' && row.included) return false;
    if (filter === 'attention' && (!row.included || !rowNeedsAttention(row))) return false;
    const text = [
      rowIdentity(row),
      rowDescription(row),
      row.originalCategory,
      row.originalQuantity,
      row.worksheet,
      ...(row.specificationRequirements || []).map((requirement) =>
        `${requirement.name} ${formatSourceValue(requirement.structuredValue)} ${requirement.originalSourceText || ''}`,
      ),
    ].map(formatSourceValue).join(' ').toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });
}

function sessionAwareError(error) {
  if (error.status === 401) {
    return 'Your staff session has expired. Sign in again, then reopen this import preview.';
  }
  if (error.status === 403) {
    return 'This action was not authorized. Refresh your staff session and try again.';
  }
  return error.message || 'The import request could not be completed.';
}

export default function ProductResearchImportReview() {
  const { runId, importId } = useParams();
  const navigate = useNavigate();
  const initial = useResource(loadImport, { runId, importId });
  const [record, setRecord] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [editingRow, setEditingRow] = useState(null);
  const [savingRowKey, setSavingRowKey] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [reconciling, setReconciling] = useState(false);

  useEffect(() => {
    setRecord(initial.data || null);
    if (!initial.data) return;
    try {
      const previousValidationError = window.sessionStorage.getItem(
        `lwendo-product-research-import-validation:${importId}`,
      );
      if (previousValidationError) setValidationError(previousValidationError);
    } catch {
      setConfirmError('This browser blocked session storage. Keep this page open to retain import validation details.');
    }
  }, [initial.data, importId]);

  const rows = record?.rows || [];
  const counts = useMemo(() => {
    const includedRows = rows.filter((row) => row.included);
    return {
      total: rows.length,
      included: includedRows.length,
      excluded: rows.length - includedRows.length,
      attention: includedRows.filter(rowNeedsAttention).length,
      blocked: includedRows.filter(isImportRowBlocked).length,
    };
  }, [rows]);
  const visibleRows = useMemo(
    () => filterRows(rows, filter, query),
    [rows, filter, query],
  );
  const pageCount = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const pageRows = visibleRows.slice((page - 1) * pageSize, page * pageSize);
  const isReviewable = record?.status === 'preview';
  const canRetryConfirmation = record?.status === 'preview' ||
    (record?.status === 'failed' && !validationError);
  const hasBackendValidationError = Boolean(validationError);
  const canConfirm = Boolean(
    canRetryConfirmation &&
    counts.included > 0 &&
    counts.blocked === 0 &&
    !confirming &&
    !hasBackendValidationError &&
    !reconciling,
  );

  function clearSavedValidationError() {
    try {
      window.sessionStorage.removeItem(
        `lwendo-product-research-import-validation:${importId}`,
      );
    } catch {
      setConfirmError('This browser could not clear the saved validation note. Refresh the preview before retrying.');
    }
  }

  async function saveRow(rowKey, payload) {
    setSavingRowKey(rowKey);
    try {
      const response = await updateCatalogueImportRow(
        runId,
        importId,
        rowKey,
        payload,
      );
      setRecord((current) => current && ({
        ...current,
        rows: current.rows.map((row) =>
          row.rowKey === rowKey ? response.row : row,
        ),
        summary: response.summary,
      }));
      setValidationError('');
      setConfirmError('');
      clearSavedValidationError();
    } finally {
      setSavingRowKey('');
    }
  }

  async function toggleIncluded(row) {
    setSavingRowKey(row.rowKey);
    try {
      const response = await updateCatalogueImportRow(
        runId,
        importId,
        row.rowKey,
        { included: !row.included },
      );
      setRecord((current) => current && ({
        ...current,
        rows: current.rows.map((currentRow) =>
          currentRow.rowKey === row.rowKey ? response.row : currentRow,
        ),
        summary: response.summary,
      }));
      setValidationError('');
      setConfirmError('');
      clearSavedValidationError();
    } catch (error) {
      setConfirmError(sessionAwareError(error));
    } finally {
      setSavingRowKey('');
    }
  }

  async function navigateAfterCommit(result) {
    navigate(`/product-research/${runId}`, {
      replace: true,
      state: { importedCount: result.createdItemCount || 0 },
    });
  }

  async function checkConfirmationState(validationFailure = false) {
    setReconciling(true);
    try {
      const latest = await getCatalogueImport(runId, importId);
      setRecord(latest);
      if (latest.status === 'committed') {
        await navigateAfterCommit({
          createdItemCount: latest.createdItemIds?.length || counts.included,
        });
        return;
      }
      if (latest.status === 'confirming') {
        setConfirmError('Confirmation is still running on the server. Check the status again before retrying.');
      } else {
        setConfirmError(
          validationFailure && latest.status === 'failed'
            ? 'The backend rejected this preview during validation. Failed previews cannot be edited; create a corrected preview from the research run.'
            : latest.status === 'failed'
            ? 'The import can be retried safely. The server will resume using the existing item IDs.'
            : 'The server has not committed this import. Resolve any validation warnings, then retry.',
        );
      }
    } catch (error) {
      setConfirmError(
        `${sessionAwareError(error)} The current server state could not be checked; do not assume that nothing was committed.`,
      );
    } finally {
      setReconciling(false);
    }
  }

  async function confirmImport() {
    setConfirming(true);
    setConfirmError('');
    setValidationError('');
    try {
      const result = await confirmCatalogueImport(runId, importId);
      await navigateAfterCommit(result);
    } catch (error) {
      setConfirmError(sessionAwareError(error));
      if (error.status === 400) {
        setValidationError(error.message);
        try {
          window.sessionStorage.setItem(
            `lwendo-product-research-import-validation:${importId}`,
            error.message,
          );
        } catch {
          setConfirmError(`${sessionAwareError(error)} This browser could not save the validation result; keep this page open.`);
        }
      }
      await checkConfirmationState(error.status === 400);
    } finally {
      setConfirming(false);
    }
  }

  if (initial.loading && !record) {
    return <LoadingState label="Loading catalogue preview…" />;
  }
  if (initial.error && !record) {
    return (
      <>
        <div className="research-back-link">
          <Link to={`/product-research/${runId}`}><ArrowLeft size={15} /> Back to research run</Link>
        </div>
        <ErrorState message={initial.error} onRetry={initial.refresh} />
      </>
    );
  }
  if (!record) {
    return <ErrorState message="The import preview could not be loaded." onRetry={initial.refresh} />;
  }

  const committed = record.status === 'committed';
  const blockedRowNames = rows
    .filter((row) => row.included && isImportRowBlocked(row))
    .map((row) => {
      const messages = getRowWarnings(row).map((warning) => warning.message || warning.code);
      return `${rowIdentity(row)} (${row.worksheet || 'CSV'} row ${row.rowNumber})${messages.length ? `: ${messages.join('; ')}` : ''}`;
    });

  return (
    <>
      <div className="research-back-link">
        <Link to={`/product-research/${runId}`}><ArrowLeft size={15} /> Back to research run</Link>
      </div>
      <PageHeader
        action={(
          <span className={`research-import-status research-import-status--${record.status}`}>
            {formatCatalogueType(record.status)}
          </span>
        )}
        description="Inspect extracted source values and correct structured requirements before import."
        title={record.source?.originalFileName || 'Catalogue import preview'}
      />

      <section className="research-import-summary panel">
        <div className="research-import-summary__file">
          <span className="research-file-icon"><FileSpreadsheet size={18} /></span>
          <span>
            <strong>{record.source?.originalFileName || 'Catalogue file'}</strong>
            <small>
              {record.source?.sizeBytes
                ? `${(record.source.sizeBytes / 1024 / 1024).toFixed(2)} MiB`
                : 'Size unavailable'}
              {record.expiresAt ? ` · Preview expires ${formatDate(record.expiresAt)}` : ''}
            </small>
          </span>
        </div>
        <div className="research-import-summary__counts">
          <div><strong>{counts.total}</strong><span>Total rows</span></div>
          <div><strong>{counts.included}</strong><span>Included</span></div>
          <div><strong>{counts.excluded}</strong><span>Excluded</span></div>
          <div className={counts.attention ? 'research-count--attention' : ''}>
            <strong>{counts.attention}</strong><span>Need attention</span>
          </div>
        </div>
      </section>

      {record.status === 'confirming' && (
        <div className="research-alert research-alert--info" role="status">
          <AlertCircle size={17} />
          <span>Confirmation is in progress. Check the server status before attempting another confirmation.</span>
          <Button disabled={reconciling} onClick={checkConfirmationState} size="small" variant="secondary">
            {reconciling ? 'Checking…' : 'Check status'}
          </Button>
        </div>
      )}
      {record.status === 'failed' && (
        <div className="research-alert research-alert--warning" role="status">
          <AlertTriangle size={17} />
          <span>
            {record.failureMessage || 'The previous attempt did not finish.'}
            {record.createdItemIds?.length
              ? ` ${record.createdItemIds.length} item(s) were recorded and will not be duplicated on retry.`
              : ''}
          </span>
        </div>
      )}
      {committed && (
        <div className="research-alert research-alert--success" role="status">
          <CheckCircle2 size={17} />
          <span>This import is confirmed. Its items are available in the research run.</span>
          <Link className="text-link" to={`/product-research/${runId}`}>Open run</Link>
        </div>
      )}
      {confirmError && !committed && (
        <div className="research-alert research-alert--error" role="alert">
          <AlertCircle size={17} /> <span>{confirmError}</span>
        </div>
      )}
      {validationError && (
        <div className="research-alert research-alert--error" role="alert">
          <AlertCircle size={17} />
          <span>
            Backend validation blocked this import: {validationError}
            {record.status === 'preview'
              ? 'Review or edit the relevant preview rows before retrying.'
              : 'Create a corrected preview from the research run.'}
          </span>
          {record.status === 'failed' && (
            <Link className="text-link" to={`/product-research/${runId}`}>Return to run</Link>
          )}
        </div>
      )}
      {initial.error && record && (
        <div className="research-alert research-alert--error" role="alert">
          <AlertCircle size={17} />
          <span>{initial.error}</span>
          <Button onClick={initial.refresh} size="small" variant="secondary">Refresh preview</Button>
        </div>
      )}

      <section className="panel research-preview-panel">
        <div className="list-toolbar">
          <div className="list-toolbar__title">
            <h2>Rows for review</h2>
            <span>{visibleRows.length}</span>
          </div>
          <div className="list-toolbar__controls">
            <label className="search-field">
              <Search aria-hidden="true" size={16} />
              <input
                aria-label="Search imported rows"
                onChange={(event) => {
                  setPage(1);
                  setQuery(event.target.value);
                }}
                placeholder="Search products or specifications…"
                value={query}
              />
            </label>
            <label className="filter-field">
              <select
                aria-label="Filter preview rows"
                onChange={(event) => {
                  setPage(1);
                  setFilter(event.target.value);
                }}
                value={filter}
              >
                {filters.map((value) => (
                  <option key={value} value={value}>
                    {value === 'all' ? 'All rows' : formatCatalogueType(value)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        {pageRows.length ? (
          <>
            <div className="table-scroll">
              <table className="data-table research-preview-table">
                <thead>
                  <tr>
                    <th>Include</th>
                    <th>Product / original description</th>
                    <th>Category</th>
                    <th>Original quantity</th>
                    <th>Individual specifications</th>
                    <th>Original list no.</th>
                    <th>Notes</th>
                    <th>Catalogue image URL</th>
                    <th>Original source price (ZAR)</th>
                    <th>Source</th>
                    <th>Validation</th>
                    <th><span className="sr-only">Action</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => {
                    const rowWarnings = getRowWarnings(row);
                    const blocked = isImportRowBlocked(row);
                    const needsAttention = rowNeedsAttention(row);
                    return (
                      <tr
                        className={!row.included ? 'research-preview-row--excluded' : ''}
                        key={row.rowKey}
                      >
                        <td>
                          <label className="research-include-toggle">
                            <input
                              aria-label={`${row.included ? 'Exclude' : 'Include'} ${rowIdentity(row)}`}
                              checked={Boolean(row.included)}
                              disabled={!isReviewable || savingRowKey === row.rowKey}
                              onChange={() => toggleIncluded(row)}
                              type="checkbox"
                            />
                          </label>
                        </td>
                        <td>
                          <span className="research-item-cell">
                            <strong>{rowIdentity(row)}</strong>
                            <small>{rowDescription(row)}</small>
                          </span>
                        </td>
                        <td>{formatSourceValue(row.originalCategory)}</td>
                        <td>
                          {formatSourceValue(row.originalQuantity)}
                          {row.originalQuantityUnit ? ` ${row.originalQuantityUnit}` : ''}
                        </td>
                        <td>
                          {specificationCells(row)}
                        </td>
                        <td>{formatSourceValue(row.originalCatalogueListNumber)}</td>
                        <td>{formatSourceValue(row.originalSourceNotes)}</td>
                        <td>{sourceLink(row.originalImageUrl, 'Open catalogue URL · unverified')}</td>
                        <td>
                          {formatSourceValue(row.originalCataloguePrice)}
                          {row.originalCataloguePrice !== undefined && row.originalCataloguePrice !== null && row.originalCataloguePrice !== '' && (
                            <small className="research-catalogue-price-note">Catalogue value · not a verified supplier quote</small>
                          )}
                        </td>
                        <td>
                          {row.worksheet || 'CSV'}
                          {row.rowNumber ? ` · row ${row.rowNumber}` : ''}
                        </td>
                        <td>
                          {!row.included ? (
                            <span className="research-row-validation research-row-validation--excluded">Excluded</span>
                          ) : blocked ? (
                            <span className="research-row-validation research-row-validation--blocked">Blocked</span>
                          ) : needsAttention ? (
                            <span className="research-row-validation research-row-validation--attention">Needs review</span>
                          ) : (
                            <span className="research-row-validation research-row-validation--ready">Ready to import</span>
                          )}
                          {rowWarnings.length > 0 && (
                            <small className="table-subtext">
                              {rowWarnings.length} warning{rowWarnings.length === 1 ? '' : 's'}
                            </small>
                          )}
                        </td>
                        <td className="table-action">
                          <Button
                            aria-label={`Review ${rowIdentity(row)}`}
                            disabled={!isReviewable || savingRowKey === row.rowKey}
                            onClick={() => setEditingRow(row)}
                            size="small"
                            variant="secondary"
                          >
                            <Pencil size={14} /> Review
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="pagination-bar">
              <span>
                Showing {((page - 1) * pageSize) + 1}–
                {Math.min(page * pageSize, visibleRows.length)} of {visibleRows.length}
              </span>
              <div>
                <Button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} size="small" variant="secondary">
                  <ChevronUp size={14} /> Previous
                </Button>
                <span>Page {page} of {pageCount}</span>
                <Button disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)} size="small" variant="secondary">
                  Next <ChevronDown size={14} />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="research-preview-empty">
            No rows match this filter. Excluded rows remain available in the “Excluded” view.
          </div>
        )}
      </section>

      {!committed && (
        <section className="panel research-confirm-panel">
          <div>
            <h2>Confirm catalogue import</h2>
            <p>
              {counts.included} included · {counts.excluded} excluded ·
              {' '}{counts.attention} included row(s) need attention
            </p>
            {counts.blocked > 0 && (
              <p className="research-confirm-panel__error">
                {counts.blocked} included row(s) have blocking validation warnings.
                Exclude them or correct the fields before confirming.
              </p>
            )}
            {blockedRowNames.length > 0 && (
              <ul className="research-blocked-list">
                {blockedRowNames.slice(0, 5).map((name) => <li key={name}>{name}</li>)}
                {blockedRowNames.length > 5 && <li>and {blockedRowNames.length - 5} more</li>}
              </ul>
            )}
          </div>
          <Button disabled={!canConfirm} onClick={confirmImport}>
            {confirming
              ? 'Confirming…'
              : record.status === 'failed' && validationError
                ? 'Validation failed — create a new preview'
                : record.status === 'failed'
                  ? 'Retry confirmation safely'
                  : 'Confirm import'}
          </Button>
        </section>
      )}

      {record.status !== 'committed' && !isReviewable && record.status !== 'confirming' && (
        <div className="research-readonly-note">
          This preview is in the {formatCatalogueType(record.status).toLowerCase()} state and can no longer be edited.
          {record.status === 'failed' && validationError
            ? ' Start a new preview after correcting its column mapping or source values.'
            : ''}
        </div>
      )}

      {editingRow && (
        <Modal
          onClose={() => {
            if (!savingRowKey) setEditingRow(null);
          }}
          size="large"
          title={`Review source row ${editingRow.rowNumber}`}
        >
          <ImportRowEditor
            onClose={() => setEditingRow(null)}
            onSave={(payload) => saveRow(editingRow.rowKey, payload)}
            row={editingRow}
            saving={savingRowKey === editingRow.rowKey}
          />
        </Modal>
      )}
    </>
  );
}
