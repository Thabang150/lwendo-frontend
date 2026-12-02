import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, SlidersHorizontal } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import RequestForm from '../components/requests/RequestForm.jsx';
import RequestTable from '../components/requests/RequestTable.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useRequests } from '../hooks/useRequests.js';
import { useResource } from '../hooks/useResource.js';
import { getCategories } from '../services/categoryService.js';
import { requestService } from '../services/requestService.js';

const statuses = ['draft', 'submitted', 'processing', 'completed', 'cancelled'];

export default function Requests() {
  const { requests, loading, error, refresh } = useRequests();
  const categoriesResult = useResource(getCategories);
  const [searchParams, setSearchParams] = useSearchParams();
  const [isCreateOpen, setIsCreateOpen] = useState(() => searchParams.get('new') === '1');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const notify = useToast();

  useEffect(() => {
    if (!isCreateOpen || searchParams.get('new') !== '1') return;
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('new');
      return next;
    }, { replace: true });
  }, [isCreateOpen, searchParams, setSearchParams]);

  const filtered = useMemo(() => requests.filter((request) => {
    const text = `${request.title || ''} ${request.description || ''}`.toLowerCase();
    return text.includes(query.trim().toLowerCase()) && (!status || request.status === status);
  }), [requests, query, status]);

  async function createRequest(payload) {
    setSubmitting(true);
    try {
      await requestService.create(payload);
      notify('Procurement request created.');
      await refresh();
      closeCreate();
    } catch (createError) {
      notify(createError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function closeCreate() {
    setIsCreateOpen(false);
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('new');
      return next;
    }, { replace: true });
  }

  function openCreate() {
    setIsCreateOpen(true);
  }

  return (
    <>
      <PageHeader
        action={<Button onClick={openCreate}><Plus size={17} /> New request</Button>}
        description="Create, track and manage procurement requests."
        title="Procurement requests"
      />
      <section className="panel requests-panel">
        <div className="list-toolbar">
          <div className="list-toolbar__title"><h2>All requests</h2><span>{requests.length}</span></div>
          <div className="list-toolbar__controls">
            <label className="search-field">
              <Search size={17} />
              <input aria-label="Search requests" onChange={(event) => setQuery(event.target.value)} placeholder="Search requests…" value={query} />
            </label>
            <label className="filter-field">
              <SlidersHorizontal size={16} />
              <select aria-label="Filter by status" onChange={(event) => setStatus(event.target.value)} value={status}>
                <option value="">All statuses</option>
                {statuses.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
              </select>
            </label>
          </div>
        </div>
        {loading ? <LoadingState label="Loading procurement requests…" /> : error ? <ErrorState message={error} onRetry={refresh} /> : filtered.length ? (
          <RequestTable requests={filtered} />
        ) : requests.length ? (
          <EmptyState description="Try a different search term or status filter." title="No matching requests" />
        ) : (
          <EmptyState
            action={<Button onClick={openCreate}><Plus size={16} /> Create request</Button>}
            description="Create a request to begin tracking procurement needs."
            title="No requests yet"
          />
        )}
      </section>
      {isCreateOpen && (
        <Modal onClose={closeCreate} title="Create procurement request">
          {categoriesResult.loading ? (
            <LoadingState label="Loading categories…" />
          ) : categoriesResult.error ? (
            <ErrorState message={categoriesResult.error} onRetry={categoriesResult.refresh} />
          ) : (
            <RequestForm
              categories={categoriesResult.data || []}
              onCancel={closeCreate}
              onSubmit={createRequest}
              submitting={submitting}
            />
          )}
        </Modal>
      )}
    </>
  );
}
