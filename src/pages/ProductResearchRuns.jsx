import { useMemo, useState } from 'react';
import { ArrowUpRight, FlaskConical, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import ResearchRunForm from '../components/productResearch/ResearchRunForm.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import {
  createResearchRun,
  getResearchRuns,
} from '../services/productResearchService.js';
import { formatCatalogueType } from '../utils/productResearch.js';
import { formatDate } from '../utils/formatters.js';

const pageSize = 20;
const runStatuses = ['draft', 'active', 'completed', 'cancelled'];

function RunStatus({ status }) {
  return (
    <span className={`status-badge status-badge--${status || 'unknown'}`}>
      <span />
      {formatCatalogueType(status)}
    </span>
  );
}

export default function ProductResearchRuns() {
  const runsResult = useResource(getResearchRuns, { limit: 100 });
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const notify = useToast();
  const navigate = useNavigate();
  const runs = Array.isArray(runsResult.data) ? runsResult.data : [];
  const filteredRuns = useMemo(() => runs.filter((run) => {
    const text = `${run.name || ''} ${run.description || ''} ${run.catalogueType || ''}`
      .toLowerCase();
    return text.includes(query.trim().toLowerCase()) &&
      (!status || run.status === status);
  }), [runs, query, status]);
  const pageCount = Math.max(1, Math.ceil(filteredRuns.length / pageSize));
  const visibleRuns = filteredRuns.slice((page - 1) * pageSize, page * pageSize);

  function updateFilter(update) {
    setPage(1);
    update();
  }

  async function submitRun(payload) {
    setCreating(true);
    try {
      const run = await createResearchRun(payload);
      setCreateOpen(false);
      notify('Research run created.');
      await runsResult.refresh();
      navigate(`/product-research/${run._id}`);
    } catch (error) {
      notify(
        error.status === 401
          ? 'Your staff session has expired. Sign in again to create a research run.'
          : error.message,
        'error',
      );
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      <PageHeader
        action={<Button onClick={() => setCreateOpen(true)}><Plus size={17} /> New run</Button>}
        description="Review product requirements from client catalogues before sourcing begins."
        title="Product Research"
      />
      <section className="panel research-runs-panel">
        <div className="list-toolbar">
          <div className="list-toolbar__title">
            <h2>Research runs</h2>
            <span>{filteredRuns.length}</span>
          </div>
          <div className="list-toolbar__controls">
            <label className="search-field">
              <Search aria-hidden="true" size={17} />
              <input
                aria-label="Search research runs"
                onChange={(event) => updateFilter(() => setQuery(event.target.value))}
                placeholder="Search runs…"
                value={query}
              />
            </label>
            <label className="filter-field">
              <SlidersHorizontal aria-hidden="true" size={16} />
              <select
                aria-label="Filter runs by status"
                onChange={(event) => updateFilter(() => setStatus(event.target.value))}
                value={status}
              >
                <option value="">All statuses</option>
                {runStatuses.map((value) => (
                  <option key={value} value={value}>{formatCatalogueType(value)}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {runsResult.loading ? (
          <LoadingState label="Loading Product Research runs…" />
        ) : runsResult.error ? (
          <ErrorState message={runsResult.error} onRetry={runsResult.refresh} />
        ) : visibleRuns.length ? (
          <>
            <div className="table-scroll">
              <table className="data-table research-runs-table">
                <thead>
                  <tr>
                    <th>Research run</th>
                    <th>Catalogue</th>
                    <th>Status</th>
                    <th>Items</th>
                    <th>Created</th>
                    <th><span className="sr-only">Action</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRuns.map((run) => (
                    <tr key={run._id}>
                      <td>
                        <div className="request-cell">
                          <span className="request-cell__icon"><FlaskConical size={16} /></span>
                          <span>
                            <strong>{run.name}</strong>
                            <small>{run.description || 'No description'}</small>
                          </span>
                        </div>
                      </td>
                      <td>{formatCatalogueType(run.catalogueType)}</td>
                      <td><RunStatus status={run.status} /></td>
                      <td>{run.totalItemCount ?? 0}</td>
                      <td>{formatDate(run.createdAt)}</td>
                      <td className="table-action">
                        <Link className="text-link" to={`/product-research/${run._id}`}>
                          Open <ArrowUpRight aria-hidden="true" size={15} />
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
                {Math.min(page * pageSize, filteredRuns.length)} of {filteredRuns.length}
              </span>
              <div>
                <Button
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                  size="small"
                  variant="secondary"
                >
                  Previous
                </Button>
                <span>Page {page} of {pageCount}</span>
                <Button
                  disabled={page >= pageCount}
                  onClick={() => setPage((value) => value + 1)}
                  size="small"
                  variant="secondary"
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        ) : runs.length ? (
          <EmptyState
            description="Try a different search term or status filter."
            title="No matching research runs"
          />
        ) : (
          <EmptyState
            action={<Button onClick={() => setCreateOpen(true)}><Plus size={16} /> Create a run</Button>}
            description="Create an independent research run, then upload a catalogue for review."
            title="No research runs yet"
          />
        )}
      </section>

      {createOpen && (
        <Modal
          onClose={() => setCreateOpen(false)}
          title="Create research run"
        >
          <ResearchRunForm
            onCancel={() => setCreateOpen(false)}
            onSubmit={submitRun}
            submitting={creating}
          />
        </Modal>
      )}
    </>
  );
}
