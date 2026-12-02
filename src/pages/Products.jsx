import { useMemo, useState } from 'react';
import { ArrowUpRight, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import ProductForm from '../components/products/ProductForm.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useDebouncedValue, useResource } from '../hooks/useResource.js';
import { getCategories } from '../services/categoryService.js';
import { createProduct, getProducts } from '../services/productService.js';
import { getAllSuppliers } from '../services/supplierService.js';
import { getId } from '../utils/entities.js';
import { formatDate } from '../utils/formatters.js';

const pageSize = 25;

export default function Products() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [supplier, setSupplier] = useState('');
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
    ...(supplier ? { supplier } : {}),
    ...(status ? { isActive: status } : {}),
  }), [page, search, category, supplier, status]);
  const productsResult = useResource(getProducts, filters);
  const categoriesResult = useResource(getCategories);
  const suppliersResult = useResource(getAllSuppliers);
  const products = productsResult.data?.data || [];
  const pagination = productsResult.data?.pagination;
  const categories = categoriesResult.data || [];
  const suppliers = suppliersResult.data || [];
  const error = productsResult.error || categoriesResult.error || suppliersResult.error;
  const busy = productsResult.loading || categoriesResult.loading || suppliersResult.loading;

  function changeFilter(update) {
    setPage(1);
    update();
  }

  async function submitProduct(payload) {
    setSubmitting(true);
    try {
      await createProduct(payload);
      notify('Product created.');
      setCreateOpen(false);
      setPage(1);
      await productsResult.refresh();
    } catch (createError) {
      notify(createError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function retry() {
    productsResult.refresh();
    categoriesResult.refresh();
    suppliersResult.refresh();
  }

  return (
    <>
      <PageHeader
        action={<Button onClick={() => setCreateOpen(true)}><Plus size={17} /> New product</Button>}
        description="Maintain the product catalogue and supplier-specific listings."
        title="Products"
      />
      <section className="panel requests-panel">
        <div className="list-toolbar">
          <div className="list-toolbar__title"><h2>Product catalogue</h2><span>{pagination?.total ?? 0}</span></div>
          <div className="list-toolbar__controls">
            <label className="search-field"><Search size={17} />
              <input aria-label="Search products" onChange={(event) => changeFilter(() => setQuery(event.target.value))} placeholder="Search products…" value={query} />
            </label>
            <label className="filter-field"><SlidersHorizontal size={16} />
              <select aria-label="Filter products by category" onChange={(event) => changeFilter(() => setCategory(event.target.value))} value={category}>
                <option value="">All categories</option>
                {categories.map((entry) => <option key={entry._id} value={entry._id}>{entry.name}</option>)}
              </select>
            </label>
            <label className="filter-field">
              <select aria-label="Filter products by supplier" onChange={(event) => changeFilter(() => setSupplier(event.target.value))} value={supplier}>
                <option value="">All suppliers</option>
                {suppliers.map((entry) => <option key={entry._id} value={entry._id}>{entry.companyName}</option>)}
              </select>
            </label>
            <label className="filter-field">
              <select aria-label="Filter products by status" onChange={(event) => changeFilter(() => setStatus(event.target.value))} value={status}>
                <option value="">All statuses</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </label>
          </div>
        </div>
        {busy ? <LoadingState label="Loading product catalogue…" /> : error ? (
          <ErrorState message={error} onRetry={retry} />
        ) : products.length ? (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Product</th><th>Category</th><th>Base unit</th><th>Suppliers</th><th>Status</th><th>Updated</th><th><span className="sr-only">Action</span></th></tr></thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product._id}>
                      <td><div className="request-cell"><span className="request-cell__icon">{product.name?.slice(0, 1).toUpperCase()}</span>
                        <span><strong>{product.name}</strong><small>{product.sku || 'No SKU assigned'}</small></span></div></td>
                      <td>{typeof product.category === 'object' ? product.category?.name || '—' : categories.find((entry) => entry._id === getId(product.category))?.name || '—'}</td>
                      <td>{product.baseUnit}</td>
                      <td>{product.supplierListings?.length || 0}</td>
                      <td><span className={`status-badge ${product.isActive ? 'status-badge--completed' : 'status-badge--cancelled'}`}><span />{product.isActive ? 'Active' : 'Inactive'}</span></td>
                      <td>{formatDate(product.updatedAt)}</td>
                      <td className="table-action"><Link className="text-link" to={`/products/${product._id}`}>View <ArrowUpRight size={15} /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination-bar">
              <span>Showing {((pagination.page - 1) * pagination.limit) + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}</span>
              <div>
                <Button disabled={page <= 1 || productsResult.loading} onClick={() => setPage((value) => value - 1)} size="small" variant="secondary">Previous</Button>
                <span>Page {pagination.page} of {Math.max(pagination.totalPages, 1)}</span>
                <Button disabled={page >= pagination.totalPages || productsResult.loading} onClick={() => setPage((value) => value + 1)} size="small" variant="secondary">Next</Button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState
            action={pagination?.total === 0 && !search && !category && !supplier && !status ? <Button onClick={() => setCreateOpen(true)}><Plus size={16} /> Create product</Button> : null}
            description={pagination?.total ? 'Try another search or filter.' : 'Add a catalogue product to start managing procurement items.'}
            title={pagination?.total ? 'No matching products' : 'No products yet'}
          />
        )}
      </section>
      {createOpen && (
        <Modal onClose={() => setCreateOpen(false)} size="large" title="Create product">
          {categoriesResult.loading || suppliersResult.loading ? <LoadingState label="Loading categories and suppliers…" /> : categoriesResult.error || suppliersResult.error ? (
            <ErrorState message={categoriesResult.error || suppliersResult.error} onRetry={() => {
              categoriesResult.refresh();
              suppliersResult.refresh();
            }} />
          ) : (
            <ProductForm
              categories={categories}
              onCancel={() => setCreateOpen(false)}
              onSubmit={submitProduct}
              submitting={submitting}
              suppliers={suppliers}
            />
          )}
        </Modal>
      )}
    </>
  );
}
