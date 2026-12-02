import { useMemo, useState } from 'react';
import { ArrowUpRight, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import CategoryForm from '../components/categories/CategoryForm.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import { categoryService, getCategories } from '../services/categoryService.js';
import { formatDate } from '../utils/formatters.js';
import { getId } from '../utils/entities.js';
import { getChildCategories, getTopLevelCategories } from '../utils/categories.js';

export default function Categories() {
  const { data, loading, error, refresh } = useResource(getCategories);
  const allCategories = Array.isArray(data) ? data : [];
  const categories = getTopLevelCategories(allCategories);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState(undefined);
  const [submitting, setSubmitting] = useState(false);
  const notify = useToast();

  const filtered = useMemo(() => categories.filter((category) => {
    const text = `${category.name || ''} ${category.description || ''}`.toLowerCase();
    return text.includes(query.trim().toLowerCase()) &&
      (!status || String(category.isActive) === status);
  }), [categories, query, status]);

  async function saveCategory(payload) {
    setSubmitting(true);
    try {
      if (selected) await categoryService.update(selected._id, payload);
      else await categoryService.create(payload);
      notify(selected ? 'Category updated.' : 'Category created.');
      setSelected(undefined);
      await refresh();
    } catch (saveError) {
      notify(saveError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(category) {
    setSubmitting(true);
    try {
      await categoryService.update(category._id, { isActive: !category.isActive });
      notify(`Category ${category.isActive ? 'deactivated' : 'activated'}.`);
      await refresh();
    } catch (statusError) {
      notify(statusError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function removeCategory(category) {
    const hasChildren = categories.some(
      (entry) => getId(entry.parentCategory) === getId(category),
    );
    if (hasChildren) {
      notify('Move or delete its subcategories before deleting this category.', 'error');
      return;
    }
    if (!window.confirm(`Delete category "${category.name}"? This cannot be undone.`)) return;
    setSubmitting(true);
    try {
      await categoryService.remove(category._id);
      notify('Category deleted.');
      await refresh();
    } catch (deleteError) {
      notify(deleteError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        action={<Button onClick={() => setSelected(null)}><Plus size={17} /> Add Main Category</Button>}
        description="Organise products and suppliers with a clear category hierarchy."
        title="Categories"
      />
      <section className="panel requests-panel">
        <div className="list-toolbar">
          <div className="list-toolbar__title"><h2>Main categories</h2><span>{categories.length}</span></div>
          <div className="list-toolbar__controls">
            <label className="search-field"><Search size={17} />
              <input aria-label="Search categories" onChange={(event) => setQuery(event.target.value)} placeholder="Search categories…" value={query} />
            </label>
            <label className="filter-field">
              <select aria-label="Filter categories by status" onChange={(event) => setStatus(event.target.value)} value={status}>
                <option value="">All statuses</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </label>
          </div>
        </div>
        {loading ? <LoadingState label="Loading categories…" /> : error ? <ErrorState message={error} onRetry={refresh} /> : filtered.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Category</th><th>Subcategories</th><th>Status</th><th>Updated</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {filtered.map((category) => {
                  const childCount = getChildCategories(category, allCategories).length;
                  return (
                    <tr key={category._id}>
                      <td><div className="request-cell"><span className="request-cell__icon">{category.name?.slice(0, 1).toUpperCase()}</span>
                        <span><strong>{category.name}</strong><small>{category.description || 'No description'}</small></span></div></td>
                      <td>{childCount}</td>
                      <td><span className={`status-badge ${category.isActive ? 'status-badge--completed' : 'status-badge--cancelled'}`}><span />{category.isActive ? 'Active' : 'Inactive'}</span></td>
                      <td>{formatDate(category.updatedAt)}</td>
                      <td><div className="row-actions">
                        <button aria-label={`Edit ${category.name}`} className="icon-button" disabled={submitting} onClick={() => setSelected(category)} type="button"><Edit3 size={15} /></button>
                        <Link className="text-link" to={`/categories/${category._id}`}>Manage subcategories <ArrowUpRight size={15} /></Link>
                        <button className="subtle-link" disabled={submitting} onClick={() => toggleActive(category)} type="button">{category.isActive ? 'Deactivate' : 'Activate'}</button>
                        <button aria-label={`Delete ${category.name}`} className="icon-button icon-button--quiet" disabled={submitting || childCount > 0} onClick={() => removeCategory(category)} title={childCount ? 'Move or delete child categories first' : 'Delete category'} type="button"><Trash2 size={15} /></button>
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            action={categories.length === 0 ? <Button onClick={() => setSelected(null)}><Plus size={16} /> Add Main Category</Button> : null}
            description={categories.length ? 'Try another search or status filter.' : 'Create the first category to organise procurement records.'}
            title={categories.length ? 'No matching categories' : 'No main categories yet'}
          />
        )}
      </section>
      {selected !== undefined && (
        <Modal onClose={() => setSelected(undefined)} title={selected ? 'Edit category' : 'Create category'}>
          <CategoryForm
            category={selected}
            parentCategoryId={null}
            onCancel={() => setSelected(undefined)}
            onSubmit={saveCategory}
            submitting={submitting}
          />
        </Modal>
      )}
    </>
  );
}
