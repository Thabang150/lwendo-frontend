import { useMemo, useState } from 'react';
import { ArrowUpRight, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import SupplierForm from '../components/suppliers/SupplierForm.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useDebouncedValue, useResource } from '../hooks/useResource.js';
import { getCategories } from '../services/categoryService.js';
import { createSupplier, getSuppliers } from '../services/supplierService.js';
import { getId } from '../utils/entities.js';
import { formatDate } from '../utils/formatters.js';
import CategoryPath from '../components/categories/CategoryPath.jsx';

const pageSize = 25;

export default function Suppliers() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const notify = useToast();
  const search = useDebouncedValue(query.trim());
  const filters = useMemo(() => ({
    page,
    limit: pageSize,
    ...(search ? { search } : {}),
    ...(category ? { category } : {}),
    ...(status ? { isActive: status } : {}),
  }), [page, search, category, status]);
  const {
    data: result,
    loading,
    error,
    refresh,
  } = useResource(getSuppliers, filters);
  const categoriesResult = useResource(getCategories);
  const suppliers = result?.data || [];
  const pagination = result?.pagination;
  const categories = categoriesResult.data || [];

  async function submitSupplier(payload) {
    setSubmitting(true);
    try {
      await createSupplier(payload);
      notify('Supplier registered.');
      setCreateOpen(false);
      setPage(1);
      await refresh();
    } catch (createError) {
      notify(createError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function updateFilter(update) {
    setPage(1);
    update();
  }

  const hasError = error || categoriesResult.error;
  const busy = loading || categoriesResult.loading;

  return (
    <>
      <PageHeader
        action={<Button onClick={() => setCreateOpen(true)}><Plus size={17} /> Register supplier</Button>}
        description="Manage supplier profiles, contacts and category associations."
        title="Suppliers"
      />
      <section className="panel requests-panel">
        <div className="list-toolbar">
          <div className="list-toolbar__title"><h2>Supplier directory</h2><span>{pagination?.total ?? 0}</span></div>
          <div className="list-toolbar__controls">
            <label className="search-field"><Search size={17} />
              <input aria-label="Search suppliers" onChange={(event) => updateFilter(() => setQuery(event.target.value))} placeholder="Search suppliers…" value={query} />
            </label>
            <label className="filter-field"><SlidersHorizontal size={16} />
              <select aria-label="Filter suppliers by category" onChange={(event) => updateFilter(() => setCategory(event.target.value))} value={category}>
                <option value="">All categories</option>
                {categories.map((entry) => <option key={entry._id} value={entry._id}>{entry.name}</option>)}
              </select>
            </label>
            <label className="filter-field">
              <select aria-label="Filter suppliers by status" onChange={(event) => updateFilter(() => setStatus(event.target.value))} value={status}>
                <option value="">All statuses</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </label>
          </div>
        </div>
        {busy ? <LoadingState label="Loading suppliers…" /> : hasError ? (
          <ErrorState
            message={hasError}
            onRetry={() => {
              refresh();
              categoriesResult.refresh();
            }}
          />
        ) : suppliers.length ? (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Supplier</th><th>Categories</th><th>Primary contact</th><th>Status</th><th>Updated</th><th><span className="sr-only">Action</span></th></tr></thead>
                <tbody>
                  {suppliers.map((supplier) => (
                    <tr key={supplier._id}>
                      <td><div className="request-cell"><span className="request-cell__icon">{supplier.companyName?.slice(0, 1).toUpperCase()}</span>
                        <span><strong>{supplier.companyName}</strong><small>{supplier.tradingName || supplier.registrationNumber || 'Supplier profile'}</small></span></div></td>
                      <td>{(supplier.categories || []).map((id) => (
                        <span className="supplier-category-path" key={getId(id)}>
                          <CategoryPath categoryId={id} categories={categories} />
                        </span>
                      ))}</td>
                      <td>{supplier.email || supplier.phone || '—'}</td>
                      <td><span className={`status-badge ${supplier.isActive ? 'status-badge--completed' : 'status-badge--cancelled'}`}><span />{supplier.isActive ? 'Active' : 'Inactive'}</span></td>
                      <td>{formatDate(supplier.updatedAt)}</td>
                      <td className="table-action"><Link className="text-link" to={`/suppliers/${supplier._id}`}>View <ArrowUpRight size={15} /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination-bar">
              <span>Showing {((pagination.page - 1) * pagination.limit) + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}</span>
              <div>
                <Button disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} size="small" variant="secondary">Previous</Button>
                <span>Page {pagination.page} of {Math.max(pagination.totalPages, 1)}</span>
                <Button disabled={page >= pagination.totalPages || loading} onClick={() => setPage((value) => value + 1)} size="small" variant="secondary">Next</Button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState
            action={pagination?.total === 0 && !search && !category && !status ? <Button onClick={() => setCreateOpen(true)}><Plus size={16} /> Register supplier</Button> : null}
            description={pagination?.total ? 'Try another search or filter.' : 'Register a supplier to build your supplier directory.'}
            title={pagination?.total ? 'No matching suppliers' : 'No suppliers yet'}
          />
        )}
      </section>
      {createOpen && (
        <Modal onClose={() => setCreateOpen(false)} size="large" title="Register supplier">
          {categoriesResult.loading ? <LoadingState label="Loading categories…" /> : categoriesResult.error ? (
            <ErrorState message={categoriesResult.error} onRetry={categoriesResult.refresh} />
          ) : (
            <SupplierForm
              categories={categories}
              onCancel={() => setCreateOpen(false)}
              onSubmit={submitSupplier}
              submitting={submitting}
            />
          )}
        </Modal>
      )}
    </>
  );
}
