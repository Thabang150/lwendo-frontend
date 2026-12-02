import { useMemo, useState } from 'react';
import { ArrowLeft, Edit3, Plus, Trash2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import CategoryForm from '../components/categories/CategoryForm.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import { categoryService, getCategories } from '../services/categoryService.js';
import { getChildCategories, getParentId } from '../utils/categories.js';
import { getId } from '../utils/entities.js';
import { formatDate } from '../utils/formatters.js';

const categoryLoader = () => getCategories();

export default function CategoryDetail() {
  const { id } = useParams();
  const { data, loading, error, refresh } = useResource(categoryLoader);
  const categories = Array.isArray(data) ? data : [];
  const category = categories.find((entry) => getId(entry) === id);
  const children = useMemo(
    () => getChildCategories(id, categories),
    [id, categories],
  );
  const [selected, setSelected] = useState(undefined);
  const [submitting, setSubmitting] = useState(false);
  const notify = useToast();
  const parentName = category
    ? categories.find((entry) => getId(entry) === getParentId(category))?.name
    : '';

  async function saveCategory(payload) {
    setSubmitting(true);
    try {
      if (selected) await categoryService.update(selected._id, payload);
      else await categoryService.create(payload);
      notify(selected ? 'Subcategory updated.' : 'Subcategory created.');
      setSelected(undefined);
      await refresh();
    } catch (saveError) {
      notify(saveError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function removeCategory(child) {
    if (getChildCategories(child, categories).length) {
      notify('Move or delete its subcategories before deleting this category.', 'error');
      return;
    }
    if (!window.confirm(`Delete subcategory "${child.name}"? This cannot be undone.`)) return;
    setSubmitting(true);
    try {
      await categoryService.remove(child._id);
      notify('Subcategory deleted.');
      await refresh();
    } catch (deleteError) {
      notify(deleteError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingState label="Loading category…" />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!category) return <ErrorState message="This category could not be found." onRetry={refresh} />;

  return (
    <>
      <PageHeader
        action={<Button onClick={() => setSelected(null)}><Plus size={17} /> Add Subcategory</Button>}
        description={<Link className="back-link" to="/categories"><ArrowLeft size={15} /> Main categories</Link>}
        title={category.name}
      />
      <section className="panel category-overview">
        <div className="detail-overview__top">
          <span className="status-badge status-badge--neutral">{parentName ? `Subcategory of ${parentName}` : 'Main category'}</span>
          <span className={`status-badge ${category.isActive ? 'status-badge--completed' : 'status-badge--cancelled'}`}>
            <span />{category.isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
        <h2>{category.name}</h2>
        <p className="detail-description">{category.description || 'No description provided.'}</p>
        <p className="field-hint">{children.length} subcategor{children.length === 1 ? 'y' : 'ies'} · Updated {formatDate(category.updatedAt)}</p>
      </section>
      <section className="panel requests-panel">
        <div className="panel__header">
          <div><h2>Subcategories</h2><p>Categories directly within {category.name}.</p></div>
          <Button onClick={() => setSelected(null)} size="small"><Plus size={15} /> Add Subcategory</Button>
        </div>
        {children.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Subcategory</th><th>Status</th><th>Updated</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {children.map((child) => {
                  const hasChildren = getChildCategories(child, categories).length > 0;
                  return (
                    <tr key={getId(child)}>
                      <td><div className="request-cell"><span className="request-cell__icon">{child.name?.slice(0, 1).toUpperCase()}</span>
                        <span><strong>{child.name}</strong><small>{child.description || 'No description'}</small></span></div></td>
                      <td><span className={`status-badge ${child.isActive ? 'status-badge--completed' : 'status-badge--cancelled'}`}><span />{child.isActive ? 'Active' : 'Inactive'}</span></td>
                      <td>{formatDate(child.updatedAt)}</td>
                      <td><div className="row-actions">
                        {hasChildren && <Link className="text-link" to={`/categories/${getId(child)}`}>Manage children</Link>}
                        <button aria-label={`Edit ${child.name}`} className="icon-button" disabled={submitting} onClick={() => setSelected(child)} type="button"><Edit3 size={15} /></button>
                        <button aria-label={`Delete ${child.name}`} className="icon-button icon-button--quiet" disabled={submitting || hasChildren} onClick={() => removeCategory(child)} title={hasChildren ? 'Move or delete child categories first' : 'Delete category'} type="button"><Trash2 size={15} /></button>
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            action={<Button onClick={() => setSelected(null)}><Plus size={16} /> Add Subcategory</Button>}
            description="Create subcategories to organise this part of your catalogue."
            title="No subcategories yet"
          />
        )}
      </section>
      {selected !== undefined && (
        <Modal onClose={() => setSelected(undefined)} title={selected ? 'Edit subcategory' : 'Add subcategory'}>
          <CategoryForm
            category={selected}
            parentCategoryId={id}
            parentCategoryName={category.name}
            onCancel={() => setSelected(undefined)}
            onSubmit={saveCategory}
            submitting={submitting}
          />
        </Modal>
      )}
    </>
  );
}
