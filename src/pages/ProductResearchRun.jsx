import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, FileSpreadsheet, Search } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import CatalogueUpload from '../components/productResearch/CatalogueUpload.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import {
  getResearchItems,
  getResearchRun,
} from '../services/productResearchService.js';
import {
  formatCatalogueType,
  formatSourceValue,
} from '../utils/productResearch.js';
import { formatDate } from '../utils/formatters.js';

const pageSize = 25;

async function loadRunWorkspace({ runId }) {
  const [runResponse, items] = await Promise.all([
    getResearchRun(runId),
    getResearchItems(runId),
  ]);
  return {
    run: runResponse.run,
    summary: runResponse.summary,
    items: Array.isArray(items) ? items : [],
  };
}

function RunStatus({ status }) {
  return (
    <span className={`status-badge status-badge--${status || 'unknown'}`}>
      <span />
      {formatCatalogueType(status)}
    </span>
  );
}

function itemSpecificationSummary(item) {
  const requirements = item.specificationRequirements || [];
  if (!requirements.length) return 'No specifications supplied — clarification required';
  const verified = requirements.filter(
    (requirement) => requirement.extractionStatus === 'verified',
  ).length;
  const extracted = requirements.filter(
    (requirement) => requirement.extractionStatus === 'extracted',
  ).length;
  const needsReview = requirements.filter(
    (requirement) => requirement.extractionStatus === 'requiring_review',
  ).length;
  if (verified === requirements.length) return `${verified} verified`;
  return [
    extracted ? `${extracted} extracted · unverified` : null,
    needsReview ? `${needsReview} need review` : null,
    requirements.length - verified - extracted - needsReview
      ? `${requirements.length - verified - extracted - needsReview} pending`
      : null,
  ].filter(Boolean).join(' · ');
}

export default function ProductResearchRun() {
  const { runId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const notify = useToast();
  const workspace = useResource(loadRunWorkspace, { runId });
  const notifiedImport = useRef(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [previewId, setPreviewId] = useState('');
  const [previewStorageError, setPreviewStorageError] = useState('');
  const items = workspace.data?.items || [];
  const run = workspace.data?.run;
  const filteredItems = useMemo(() => items.filter((item) => {
    const text = [
      item.productCode,
      item.originalCatalogueListNumber,
      item.originalCategory,
      item.originalProductDescription,
    ].map(formatSourceValue).join(' ').toLowerCase();
    return text.includes(query.trim().toLowerCase());
  }), [items, query]);
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const visibleItems = filteredItems.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    try {
      setPreviewId(window.sessionStorage.getItem(`lwendo-product-research-import:${runId}`) || '');
    } catch {
      setPreviewStorageError('This browser blocked session storage. Keep an import preview URL to return to an unconfirmed catalogue.');
      notify('This browser blocked session storage. Keep the import preview URL to return to an unconfirmed catalogue.', 'error');
    }
  }, [runId]);

  useEffect(() => {
    if (!location.state?.importedCount) return;
    if (notifiedImport.current) return;
    notifiedImport.current = true;
    notify(`${location.state.importedCount} catalogue item${location.state.importedCount === 1 ? '' : 's'} imported.`);
    try {
      window.sessionStorage.removeItem(`lwendo-product-research-import:${runId}`);
      setPreviewId('');
    } catch {
      setPreviewStorageError('The import was confirmed, but this browser could not clear its saved preview link.');
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate, notify, runId]);

  function onUploaded(importPreview) {
    try {
      window.sessionStorage.setItem(
        `lwendo-product-research-import:${runId}`,
        importPreview.importId,
      );
      setPreviewId(importPreview.importId);
      setPreviewStorageError('');
    } catch {
      setPreviewStorageError('This browser blocked session storage. Keep an import preview URL to return to an unconfirmed catalogue.');
    }
    navigate(`/product-research/${runId}/imports/${importPreview.importId}`);
  }

  return (
    <>
      {workspace.loading ? (
        <LoadingState label="Loading research run…" />
      ) : workspace.error ? (
        <ErrorState message={workspace.error} onRetry={workspace.refresh} />
      ) : !run ? (
        <ErrorState message="The research run was not returned by the backend." onRetry={workspace.refresh} />
      ) : (
        <>
          <div className="research-back-link">
            <Link to="/product-research"><ArrowLeft size={15} /> All research runs</Link>
          </div>
          <PageHeader
            action={<RunStatus status={run.status} />}
            description={run.description || `${formatCatalogueType(run.catalogueType)} product catalogue research.`}
            title={run.name}
          />

          <section aria-label="Research run summary" className="research-run-summary panel">
            <div><span>Catalogue</span><strong>{formatCatalogueType(run.catalogueType)}</strong></div>
            <div><span>Run created</span><strong>{formatDate(run.createdAt)}</strong></div>
            <div><span>Research items</span><strong>{workspace.data.summary?.totalItemCount ?? run.totalItemCount ?? 0}</strong></div>
            <div><span>Confirmed source files</span><strong>{run.sourceFiles?.length || 0}</strong></div>
          </section>

          {['draft', 'active'].includes(run.status) ? (
            <section className="panel research-upload-panel">
              <div className="panel__header">
                <div>
                  <h2>Import a catalogue</h2>
                  <p>Upload a CSV or XLSX file. Review and confirm before items are created.</p>
                </div>
              </div>
              <CatalogueUpload onUploaded={onUploaded} runId={runId} />
              {previewId && (
                <div className="research-continue-preview">
                  <span>An unconfirmed preview is saved in this browser session.</span>
                  <Link className="text-link" to={`/product-research/${runId}/imports/${previewId}`}>
                    Continue latest preview <ArrowUpRight aria-hidden="true" size={15} />
                  </Link>
                </div>
              )}
              {previewStorageError && (
                <p className="field-hint research-storage-warning" role="status">{previewStorageError}</p>
              )}
            </section>
          ) : (
            <div className="research-readonly-note">
              This run is {formatCatalogueType(run.status).toLowerCase()}. New catalogue imports are available only for draft or active runs.
            </div>
          )}

          <section className="panel research-items-panel">
            <div className="list-toolbar">
              <div className="list-toolbar__title">
                <h2>Catalogue items</h2>
                <span>{items.length}</span>
              </div>
              {items.length > 0 && (
                <label className="search-field">
                  <Search aria-hidden="true" size={17} />
                  <input
                    aria-label="Search catalogue items"
                    onChange={(event) => {
                      setPage(1);
                      setQuery(event.target.value);
                    }}
                    placeholder="Search catalogue items…"
                    value={query}
                  />
                </label>
              )}
            </div>
            {items.length === 0 ? (
              <EmptyState
                description="Upload a catalogue above. Its rows will appear here only after you confirm the preview."
                title="No items imported yet"
              />
            ) : visibleItems.length ? (
              <>
                <div className="table-scroll">
                  <table className="data-table research-items-table">
                    <thead>
                      <tr>
                        <th>Source item</th>
                        <th>Category</th>
                        <th>Original quantity</th>
                        <th>Specification extraction</th>
                        <th>Source</th>
                        <th><span className="sr-only">Action</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleItems.map((item) => (
                        <tr key={item._id}>
                          <td>
                            <span className="research-item-cell">
                              <strong>{formatSourceValue(item.productCode) !== '—'
                                ? formatSourceValue(item.productCode)
                                : item.originalProductDescription}
                              </strong>
                              <small>{item.originalProductDescription}</small>
                            </span>
                          </td>
                          <td>{formatSourceValue(item.originalCategory)}</td>
                          <td>
                            {formatSourceValue(item.originalQuantity)}
                            {item.originalQuantityUnit ? ` ${item.originalQuantityUnit}` : ''}
                          </td>
                          <td>{itemSpecificationSummary(item)}</td>
                          <td>
                            {item.sourceLocation?.worksheet || '—'}
                            {item.sourceLocation?.rowNumber ? ` · row ${item.sourceLocation.rowNumber}` : ''}
                          </td>
                          <td className="table-action">
                            <Link
                              className="text-link"
                              to={`/product-research/${runId}/items/${item._id}`}
                            >
                              Review <ArrowUpRight aria-hidden="true" size={15} />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="pagination-bar">
                  <span>
                    Showing {((page - 1) * pageSize) + 1}–
                    {Math.min(page * pageSize, filteredItems.length)} of {filteredItems.length}
                  </span>
                  <div>
                    <Button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} size="small" variant="secondary">Previous</Button>
                    <span>Page {page} of {pageCount}</span>
                    <Button disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)} size="small" variant="secondary">Next</Button>
                  </div>
                </div>
              </>
            ) : (
              <EmptyState description="Try another search term." title="No matching catalogue items" />
            )}
          </section>

          <section className="panel research-source-history">
            <div className="panel__header">
              <div>
                <h2>Confirmed catalogue files</h2>
                <p>Source metadata is added to this list only after import confirmation.</p>
              </div>
            </div>
            {run.sourceFiles?.length ? (
              <div className="research-source-history__list">
                {run.sourceFiles.map((source) => (
                  <div className="research-source-history__item" key={source._id}>
                    <span className="research-source-history__icon"><FileSpreadsheet size={16} /></span>
                    <span>
                      <strong>{source.originalFileName || 'Catalogue file'}</strong>
                      <small>
                        Imported {formatDate(source.importedAt)} · {source.mimeType || 'file'}
                      </small>
                    </span>
                    <span className="research-source-history__count">
                      {source.checksumSha256 ? `SHA-256 ${source.checksumSha256.slice(0, 10)}…` : 'Source recorded'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="research-history-empty">No catalogue has been confirmed for this run.</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
