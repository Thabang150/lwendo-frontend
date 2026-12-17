import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  FileSpreadsheet,
  Layers3,
  Pause,
  Play,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import CatalogueUpload from '../components/productResearch/CatalogueUpload.jsx';
import ProductSearchLinks from '../components/productResearch/ProductSearchLinks.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import {
  deleteResearchItems,
  deleteResearchRun,
  getResearchItems,
  getResearchItemSearches,
  getResearchCategories,
  getResearchRun,
  createResearchCategoryJobs,
  pauseResearchCategoryJob,
  resumeResearchCategoryJob,
} from '../services/productResearchService.js';
import {
  areAllVisibleResearchItemsSelected,
  formatCatalogueType,
  formatSourceValue,
  maximumBulkResearchItemSelection,
  pruneResearchItemSelection,
  toggleResearchItemSelection,
} from '../utils/productResearch.js';
import { formatDate } from '../utils/formatters.js';

const pageSize = 25;
const categoryPageSize = 12;
const maximumBulkSearchItems = 25;
const maximumCategoryJobBatch = 100;
const activeJobStatuses = new Set(['initializing', 'queued', 'running', 'recovering']);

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

async function loadResearchCategories({ runId }) {
  return getResearchCategories(runId);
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
  const categoryResource = useResource(loadResearchCategories, { runId });
  const notifiedImport = useRef(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [previewId, setPreviewId] = useState('');
  const [previewStorageError, setPreviewStorageError] = useState('');
  const [selectedItemIds, setSelectedItemIds] = useState(() => new Set());
  const [selectionError, setSelectionError] = useState('');
  const [deleteMode, setDeleteMode] = useState('');
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [searchDialogOpen, setSearchDialogOpen] = useState(false);
  const [searchingItems, setSearchingItems] = useState(false);
  const [searchDialogError, setSearchDialogError] = useState('');
  const [selectedSearches, setSelectedSearches] = useState([]);
  const [activeCategoryKey, setActiveCategoryKey] = useState('');
  const [categoryQuery, setCategoryQuery] = useState('');
  const [categoryPage, setCategoryPage] = useState(1);
  const [selectedCategoryKeys, setSelectedCategoryKeys] = useState(() => new Set());
  const [categoryAction, setCategoryAction] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const sourceItems = workspace.data?.items;
  const categories = categoryResource.data || [];
  const run = workspace.data?.run;
  const latestItemStates = useMemo(() => new Map(
    categories.flatMap((category) => (category.itemStates || []).map((itemState) => [
      itemState.itemId,
      itemState,
    ])),
  ), [categories]);
  const items = useMemo(
    () => (sourceItems || []).map((item) => ({
      ...item,
      ...(latestItemStates.get(String(item._id)) || {}),
    })),
    [latestItemStates, sourceItems],
  );
  const activeCategory = categories.find((category) =>
    category.categoryKey === activeCategoryKey);
  const canStartCategoryJobs = ['draft', 'active'].includes(run?.status);
  const activeCategoryItemIds = useMemo(
    () => new Set((activeCategory?.itemStates || []).map((itemState) => itemState.itemId)),
    [activeCategory?.itemStates],
  );
  const filteredItems = useMemo(() => items.filter((item) => {
    const text = [
      item.productCode,
      item.originalCatalogueListNumber,
      item.originalCategory,
      item.originalProductDescription,
    ].map(formatSourceValue).join(' ').toLowerCase();
    return (
      (!activeCategory || activeCategoryItemIds.has(String(item._id))) &&
      text.includes(query.trim().toLowerCase())
    );
  }), [activeCategory, activeCategoryItemIds, items, query]);
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const visibleItems = filteredItems.slice((page - 1) * pageSize, page * pageSize);
  const visibleItemIds = visibleItems.map((item) => item._id);
  const availableItemIds = useMemo(() => new Set(items.map((item) => item._id)), [items]);
  const allVisibleSelected = areAllVisibleResearchItemsSelected(
    visibleItemIds,
    selectedItemIds,
  );
  const hasRunningCategoryJobs = categories.some((category) =>
    category.jobs?.some((job) => activeJobStatuses.has(job.status)));
  const filteredCategories = useMemo(() => {
    const searchText = categoryQuery.trim().toLowerCase();
    return categories.filter((category) =>
      category.categoryName.toLowerCase().includes(searchText));
  }, [categories, categoryQuery]);
  const categoryPageCount = Math.max(
    1,
    Math.ceil(filteredCategories.length / categoryPageSize),
  );
  const visibleCategories = filteredCategories.slice(
    (categoryPage - 1) * categoryPageSize,
    categoryPage * categoryPageSize,
  );

  useEffect(() => {
    setSelectedItemIds(new Set());
    setSelectionError('');
    setActiveCategoryKey('');
    setCategoryQuery('');
    setCategoryPage(1);
    setSelectedCategoryKeys(new Set());
    setCategoryAction('');
    setCategoryError('');
  }, [runId]);

  useEffect(() => {
    if (!workspace.data) return;
    setSelectedItemIds((current) => pruneResearchItemSelection(current, availableItemIds));
  }, [availableItemIds, workspace.data]);

  useEffect(() => {
    const categoryKeys = new Set(categories.map((category) => category.categoryKey));
    setSelectedCategoryKeys((current) => {
      const next = new Set([...current].filter((categoryKey) => categoryKeys.has(categoryKey)));
      return next.size === current.size ? current : next;
    });
    if (activeCategoryKey && !categoryKeys.has(activeCategoryKey)) {
      setActiveCategoryKey('');
    }
  }, [activeCategoryKey, categories]);

  useEffect(() => {
    if (categoryPage > categoryPageCount) setCategoryPage(categoryPageCount);
  }, [categoryPage, categoryPageCount]);

  useEffect(() => {
    if (!hasRunningCategoryJobs) return undefined;
    const timer = window.setInterval(() => {
      void categoryResource.refresh();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [categoryResource.refresh, hasRunningCategoryJobs, workspace.refresh]);

  async function startCategoryJobs(categoryKeys, retry = false, refresh = false) {
    if (!categoryKeys.length || categoryAction) return;
    setCategoryAction(refresh ? 'refresh' : retry ? 'retry' : 'start');
    setCategoryError('');
    const outcomes = [];
    try {
      for (let index = 0; index < categoryKeys.length; index += maximumCategoryJobBatch) {
        const batch = categoryKeys.slice(index, index + maximumCategoryJobBatch);
        const response = await createResearchCategoryJobs(runId, batch, retry, refresh);
        outcomes.push(...(response.outcomes || []));
      }
      const created = outcomes.filter((entry) => entry.outcome === 'created').length;
      const existing = outcomes.filter((entry) => entry.outcome === 'already_active').length;
      const skipped = outcomes.filter((entry) => entry.outcome === 'no_eligible_items').length;
      notify(
        `${created} category job${created === 1 ? '' : 's'} ${
          refresh ? 're-queued for a fresh search' : 'queued'
        }` +
        `${existing ? `; ${existing} already active` : ''}` +
        `${skipped ? `; ${skipped} had no eligible items` : ''}.`,
      );
      await Promise.all([categoryResource.refresh(), workspace.refresh()]);
    } catch (error) {
      const message = error.message || 'Category research jobs could not be started.';
      setCategoryError(
        outcomes.length
          ? `${message} Some category jobs may already have started; refresh to verify their status.`
          : message,
      );
      await categoryResource.refresh();
    } finally {
      setCategoryAction('');
    }
  }

  async function changeCategoryJobState(job, action) {
    setCategoryAction(`${action}:${job._id}`);
    setCategoryError('');
    try {
      if (action === 'pause') await pauseResearchCategoryJob(runId, job._id);
      else await resumeResearchCategoryJob(runId, job._id);
      await Promise.all([categoryResource.refresh(), workspace.refresh()]);
      notify(action === 'pause' ? 'Category research paused.' : 'Category research resumed.');
    } catch (error) {
      setCategoryError(error.message || `The category job could not be ${action}d.`);
    } finally {
      setCategoryAction('');
    }
  }

  function toggleCategorySelection(categoryKey) {
    setSelectedCategoryKeys((current) => {
      const next = new Set(current);
      if (next.has(categoryKey)) next.delete(categoryKey);
      else next.add(categoryKey);
      return next;
    });
  }

  function toggleVisibleItems() {
    const selection = toggleResearchItemSelection(
      selectedItemIds,
      visibleItemIds,
    );
    setSelectionError(selection.limitExceeded
      ? `Bulk deletion is limited to ${maximumBulkResearchItemSelection} items. Remove some selections first.`
      : '');
    if (!selection.limitExceeded) setSelectedItemIds(selection.selectedIds);
  }

  function toggleItem(itemId) {
    const selection = toggleResearchItemSelection(selectedItemIds, [itemId]);
    setSelectionError(selection.limitExceeded
      ? `Bulk deletion is limited to ${maximumBulkResearchItemSelection} items. Remove some selections first.`
      : '');
    if (!selection.limitExceeded) setSelectedItemIds(selection.selectedIds);
  }

  async function generateSelectedSearches() {
    if (selectedItemIds.size > maximumBulkSearchItems) return;
    setSearchDialogOpen(true);
    setSearchingItems(true);
    setSearchDialogError('');
    setSelectedSearches([]);
    const selectedItems = items.filter((item) => selectedItemIds.has(item._id));
    try {
      const results = await Promise.all(selectedItems.map(async (item) => ({
        item,
        discovery: await getResearchItemSearches(runId, item._id),
      })));
      setSelectedSearches(results);
    } catch (error) {
      setSearchDialogError(
        error.message || 'Search links could not be generated for the selected items.',
      );
    } finally {
      setSearchingItems(false);
    }
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      if (deleteMode === 'run') {
        await deleteResearchRun(runId, deleteText);
        notify('Research run and its associated research data were deleted.');
        navigate('/product-research');
        return;
      }
      const result = await deleteResearchItems(runId, [...selectedItemIds]);
      setSelectedItemIds(new Set());
      setSelectionError('');
      setDeleteMode('');
      setDeleteText('');
      notify(`${result.deletedItems} item${result.deletedItems === 1 ? '' : 's'} and associated research data deleted.`);
      await workspace.refresh();
    } catch (error) {
      setDeleteError(
        error.status === 401
          ? 'Your staff session has expired. Sign in again, then retry deletion.'
          : error.message || 'The selected research data could not be deleted.',
      );
    } finally {
      setDeleting(false);
    }
  }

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
      {workspace.loading && !workspace.data ? (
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
            action={(
              <div className="detail-actions">
                <RunStatus status={run.status} />
                <Button
                  onClick={() => {
                    setDeleteMode('run');
                    setDeleteText('');
                    setDeleteError('');
                  }}
                  variant="danger"
                >
                  <Trash2 size={15} /> Delete run
                </Button>
              </div>
            )}
            description={run.description || `${formatCatalogueType(run.catalogueType)} product catalogue research.`}
            title={run.name}
          />

          <section aria-label="Research run summary" className="research-run-summary panel">
            <div><span>Catalogue</span><strong>{formatCatalogueType(run.catalogueType)}</strong></div>
            <div><span>Run created</span><strong>{formatDate(run.createdAt)}</strong></div>
            <div><span>Research items</span><strong>{workspace.data.summary?.totalItemCount ?? run.totalItemCount ?? 0}</strong></div>
            <div><span>Confirmed source files</span><strong>{run.sourceFiles?.length || 0}</strong></div>
          </section>

          <section aria-label="Category research jobs" className="panel research-categories-panel">
            <div className="panel__header">
              <div>
                <h2><Layers3 aria-hidden="true" size={17} /> Research by category</h2>
                <p>Categories come from the imported catalogue. Jobs and item progress are saved on the server.</p>
              </div>
              {hasRunningCategoryJobs && (
                <span className="research-live-status"><span /> Updating job progress</span>
              )}
            </div>
            <p className="research-phase-note" role="note">
              Category jobs search configured providers automatically. Search results are
              unverified listings; product-page extraction, qualification, and approval remain separate steps.
            </p>
            {categoryError && <p className="form-error" role="alert">{categoryError}</p>}
            {categoryResource.error && (
              <ErrorState message={categoryResource.error} onRetry={categoryResource.refresh} />
            )}
            {categoryResource.loading && !categoryResource.data ? (
              <LoadingState label="Loading category progress…" />
            ) : categories.length === 0 ? (
              <EmptyState
                description="Import and confirm catalogue items to create their category groups."
                title="No catalogue categories"
              />
            ) : (
              <>
                <div className="research-category-toolbar">
                  <span>
                    {categories.length} imported categor{categories.length === 1 ? 'y' : 'ies'}
                    {filteredCategories.length !== categories.length &&
                      ` · ${filteredCategories.length} matching`}
                  </span>
                  <label className="search-field research-category-search">
                    <Search aria-hidden="true" size={15} />
                    <input
                      aria-label="Filter research categories"
                      onChange={(event) => {
                        setCategoryPage(1);
                        setCategoryQuery(event.target.value);
                      }}
                      placeholder="Filter categories…"
                      value={categoryQuery}
                    />
                  </label>
                  <div>
                    <Button
                      disabled={!canStartCategoryJobs || categoryAction !== '' || selectedCategoryKeys.size === 0}
                      onClick={() => startCategoryJobs([...selectedCategoryKeys])}
                      size="small"
                    >
                      Start selected ({selectedCategoryKeys.size})
                    </Button>
                    <Button
                      disabled={!canStartCategoryJobs || categoryAction !== '' || selectedCategoryKeys.size === 0}
                      onClick={() => startCategoryJobs([...selectedCategoryKeys], true)}
                      size="small"
                      variant="secondary"
                    >
                      Retry selected ({selectedCategoryKeys.size})
                    </Button>
                    <Button
                      disabled={!canStartCategoryJobs || categoryAction !== '' || selectedCategoryKeys.size === 0}
                      onClick={() => startCategoryJobs([...selectedCategoryKeys], false, true)}
                      size="small"
                      variant="secondary"
                    >
                      Re-run selected ({selectedCategoryKeys.size})
                    </Button>
                    <Button
                      disabled={!canStartCategoryJobs || categoryAction !== '' || !categories.some((category) => category.counts.pending > 0)}
                      onClick={() => startCategoryJobs(
                        categories
                          .filter((category) => category.counts.pending > 0)
                          .map((category) => category.categoryKey),
                      )}
                      size="small"
                      variant="secondary"
                    >
                      Start entire catalogue
                    </Button>
                    <Button
                      disabled={!canStartCategoryJobs || categoryAction !== '' || categories.length === 0}
                      onClick={() => startCategoryJobs(
                        categories.map((category) => category.categoryKey),
                        false,
                        true,
                      )}
                      size="small"
                      variant="secondary"
                    >
                      Re-run entire catalogue
                    </Button>
                    <Button
                      disabled={!canStartCategoryJobs || categoryAction !== '' || !categories.some((category) =>
                        category.counts.itemsRequiringAttention > 0 ||
                        category.counts.queued > 0 ||
                        category.counts.researching > 0 ||
                        category.counts.paused > 0)}
                      onClick={() => startCategoryJobs(
                        categories
                          .filter((category) =>
                            category.counts.itemsRequiringAttention > 0 ||
                            category.counts.queued > 0 ||
                            category.counts.researching > 0 ||
                            category.counts.paused > 0)
                          .map((category) => category.categoryKey),
                        true,
                      )}
                      size="small"
                      variant="secondary"
                    >
                      Retry incomplete
                    </Button>
                  </div>
                </div>
                {visibleCategories.length > 0 ? (
                  <div className="research-category-grid">
                    {visibleCategories.map((category) => {
                    const job = category.activeJob;
                    const latestJob = category.jobs?.[0];
                    const categoryIsSelected = selectedCategoryKeys.has(category.categoryKey);
                    return (
                      <article
                        className={`research-category-card${activeCategoryKey === category.categoryKey ? ' research-category-card--active' : ''}`}
                        key={category.categoryKey}
                      >
                        <header>
                          <label>
                            <input
                              checked={categoryIsSelected}
                              onChange={() => toggleCategorySelection(category.categoryKey)}
                              type="checkbox"
                            />
                            <strong>{category.categoryName}</strong>
                          </label>
                          <Button
                            onClick={() => {
                              setActiveCategoryKey((current) =>
                                current === category.categoryKey ? '' : category.categoryKey);
                              setPage(1);
                            }}
                            size="small"
                            variant="secondary"
                          >
                            {activeCategoryKey === category.categoryKey ? 'Show all' : 'View items'}
                          </Button>
                        </header>
                        <div
                          aria-label={`${category.progressPercent}% of category research processed`}
                          aria-valuemax="100"
                          aria-valuemin="0"
                          aria-valuenow={category.progressPercent}
                          className="research-category-progress"
                          role="progressbar"
                        >
                          <span style={{ width: `${category.progressPercent}%` }} />
                        </div>
                        <div className="research-category-counts">
                          <span><strong>{category.totalItemCount}</strong> total</span>
                          <span><strong>{category.counts.pending}</strong> pending</span>
                          <span><strong>{category.counts.queued}</strong> queued</span>
                          <span><strong>{category.counts.researching}</strong> researching</span>
                          <span><strong>{category.counts.completed}</strong> completed</span>
                          <span><strong>{category.counts.exactMatch}</strong> exact match</span>
                          <span><strong>{category.counts.not_found}</strong> not found</span>
                          <span><strong>{category.counts.rejected}</strong> rejected</span>
                          <span><strong>{category.counts.itemsRequiringAttention}</strong> needs attention</span>
                          <span><strong>{category.counts.failed}</strong> failed</span>
                          <span><strong>{category.counts.paused}</strong> paused</span>
                        </div>
                        <div className="research-category-job">
                          {job ? (
                            <>
                              <span>
                                Job {formatCatalogueType(job.status)} · {job.processedItemCount}/{job.totalItemCount} processed
                                {job.retryCount > 0 ? ` · retry ${job.retryCount}` : ''}
                                {job.recoveryCount > 0 ? ` · recovered ${job.recoveryCount}×` : ''}
                              </span>
                              {job.lastError && <small role="status">{job.lastError}</small>}
                              <div>
                                {job.status === 'paused' ? (
                                  <Button
                                    disabled={!canStartCategoryJobs || categoryAction !== ''}
                                    onClick={() => changeCategoryJobState(job, 'resume')}
                                    size="small"
                                  >
                                    <Play size={13} /> Resume
                                  </Button>
                                ) : ['queued', 'running'].includes(job.status) ? (
                                  <Button
                                    disabled={!canStartCategoryJobs || categoryAction !== ''}
                                    onClick={() => changeCategoryJobState(job, 'pause')}
                                    size="small"
                                    variant="secondary"
                                  >
                                    <Pause size={13} /> Pause
                                  </Button>
                                ) : job.status === 'initializing' || job.status === 'recovering' ? (
                                  <span className="research-live-status"><RefreshCw size={13} /> {formatCatalogueType(job.status)}</span>
                                ) : null}
                              </div>
                            </>
                          ) : latestJob ? (
                            <span>Last job: {formatCatalogueType(latestJob.status)} · {formatDate(latestJob.completedAt || latestJob.createdAt)}</span>
                          ) : (
                            <span>No research jobs yet</span>
                          )}
                          {!job && category.counts.pending > 0 && (
                            <Button
                              disabled={!canStartCategoryJobs || categoryAction !== ''}
                              onClick={() => startCategoryJobs([category.categoryKey])}
                              size="small"
                            >
                              Start category
                            </Button>
                          )}
                          {!job && category.totalItemCount > 0 && (
                            <Button
                              disabled={!canStartCategoryJobs || categoryAction !== ''}
                              onClick={() => startCategoryJobs([category.categoryKey], false, true)}
                              size="small"
                              variant="secondary"
                            >
                              Re-run category
                            </Button>
                          )}
                          {!job && (category.counts.itemsRequiringAttention > 0 ||
                            category.counts.queued > 0 ||
                            category.counts.researching > 0 ||
                            category.counts.paused > 0) && (
                            <Button
                              disabled={!canStartCategoryJobs || categoryAction !== ''}
                              onClick={() => startCategoryJobs([category.categoryKey], true)}
                              size="small"
                              variant="secondary"
                            >
                              Retry incomplete
                            </Button>
                          )}
                        </div>
                      </article>
                    );
                    })}
                  </div>
                ) : (
                  <EmptyState description="Try another category name." title="No matching categories" />
                )}
                {filteredCategories.length > 0 && (
                  <div className="pagination-bar research-category-pagination">
                    <span>
                      Showing {((categoryPage - 1) * categoryPageSize) + 1}–
                      {Math.min(categoryPage * categoryPageSize, filteredCategories.length)}
                      {' '}of {filteredCategories.length} categories
                    </span>
                    <div>
                      <Button
                        disabled={categoryPage <= 1}
                        onClick={() => setCategoryPage((value) => value - 1)}
                        size="small"
                        variant="secondary"
                      >
                        Previous
                      </Button>
                      <span>Page {categoryPage} of {categoryPageCount}</span>
                      <Button
                        disabled={categoryPage >= categoryPageCount}
                        onClick={() => setCategoryPage((value) => value + 1)}
                        size="small"
                        variant="secondary"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {['draft', 'active'].includes(run.status) ? (
            <section className="panel research-upload-panel">
              <div className="panel__header">
                <div>
                  <h2>Import a catalogue</h2>
                  <p>Upload JSON or a legacy CSV/XLSX file. Review and confirm before items are created.</p>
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
                <div className="list-toolbar__controls">
                  {activeCategory && (
                    <span className="research-category-filter">
                      Category: <strong>{activeCategory.categoryName}</strong>
                      <Button
                        onClick={() => {
                          setActiveCategoryKey('');
                          setPage(1);
                        }}
                        size="small"
                        variant="secondary"
                      >
                        Clear
                      </Button>
                    </span>
                  )}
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
                  {selectedItemIds.size > 0 && (
                    <>
                      <Button
                        disabled={
                          searchingItems ||
                          selectedItemIds.size > maximumBulkSearchItems
                        }
                        onClick={generateSelectedSearches}
                        size="small"
                        variant="secondary"
                      >
                        Search {selectedItemIds.size} selected
                      </Button>
                      <Button
                        onClick={() => {
                          setDeleteMode('items');
                          setDeleteText('');
                          setDeleteError('');
                        }}
                        size="small"
                        variant="danger"
                      >
                        <Trash2 size={14} /> Delete {selectedItemIds.size} selected
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
            {selectionError && (
              <p className="field-hint" role="status">{selectionError}</p>
            )}
            {selectedItemIds.size > maximumBulkSearchItems && (
              <p className="field-hint" role="status">
                Search links can be generated for up to {maximumBulkSearchItems} selected items at once.
              </p>
            )}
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
                        <th>
                          <input
                            aria-label="Select all visible catalogue items"
                            checked={allVisibleSelected}
                            onChange={toggleVisibleItems}
                            type="checkbox"
                          />
                        </th>
                        <th>Source item</th>
                        <th>Category</th>
                        <th>Research status</th>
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
                            <input
                              aria-label={`Select ${item.productCode || item.originalProductDescription}`}
                              checked={selectedItemIds.has(item._id)}
                              onChange={() => toggleItem(item._id)}
                              type="checkbox"
                            />
                          </td>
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
                            <span className={`research-item-status research-item-status--${item.researchStatus || 'pending'}`}>
                              {formatCatalogueType(item.researchStatus || 'pending')}
                            </span>
                            {item.researchStateMessage && (
                              <small className="research-item-status-message">
                                {item.researchStateMessage}
                              </small>
                            )}
                          </td>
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
              <EmptyState
                description={activeCategory
                  ? 'This imported category currently has no matching items.'
                  : 'Try another search term or category.'}
                title="No matching catalogue items"
              />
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
      {deleteMode && (
        <Modal
          onClose={() => {
            if (!deleting) setDeleteMode('');
          }}
          title={deleteMode === 'run' ? 'Delete research run' : 'Delete selected items'}
        >
          <div className="form-stack">
            {deleteMode === 'run' ? (
              <>
                <p>
                  This permanently deletes <strong>{run?.name}</strong>, its catalogue items,
                  candidates, price observations and import previews. Canonical products,
                  suppliers and procurement records are not affected.
                </p>
                <label className="field">
                  <span>Type the run name to confirm</span>
                  <input
                    autoComplete="off"
                    onChange={(event) => setDeleteText(event.target.value)}
                    value={deleteText}
                  />
                </label>
              </>
            ) : (
              <>
                <p>
                  Permanently delete {selectedItemIds.size} selected catalogue item(s),
                  including their research candidates and price observations?
                </p>
                <label className="field">
                  <span>Type DELETE to confirm</span>
                  <input
                    autoComplete="off"
                    onChange={(event) => setDeleteText(event.target.value)}
                    value={deleteText}
                  />
                </label>
              </>
            )}
            {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
            <div className="form-actions">
              <Button
                disabled={deleting}
                onClick={() => setDeleteMode('')}
                variant="secondary"
              >
                Cancel
              </Button>
              <Button
                disabled={deleting || (deleteMode === 'run'
                  ? deleteText !== run?.name
                  : deleteText !== 'DELETE')}
                onClick={confirmDelete}
                variant="danger"
              >
                {deleting ? 'Deleting…' : 'Confirm deletion'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {searchDialogOpen && (
        <Modal
          onClose={() => setSearchDialogOpen(false)}
          title="Search selected catalogue items"
          size="large"
        >
          <div className="form-stack">
            <p className="field-hint">
              Search links open in separate tabs. Lwendo does not scrape search-result pages.
            </p>
            {searchDialogError && (
              <p className="form-error" role="alert">{searchDialogError}</p>
            )}
            {searchingItems && <LoadingState label="Generating product searches…" />}
            {selectedSearches.map(({ item, discovery }) => (
              <section className="research-bulk-search-item" key={item._id}>
                <h3>{item.productCode || item.originalProductDescription}</h3>
                <p>{item.originalProductDescription}</p>
                {discovery.warnings?.map((warning) => (
                  <p className="field-hint" key={warning} role="status">{warning}</p>
                ))}
                <ProductSearchLinks searches={discovery.searches || []} />
              </section>
            ))}
            <div className="form-actions">
              <Button onClick={() => setSearchDialogOpen(false)} variant="secondary">
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
