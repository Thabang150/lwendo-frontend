import { useState } from 'react';
import { ArrowLeft, Edit3, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import RequestDetails from '../components/requests/RequestDetails.jsx';
import RequestForm from '../components/requests/RequestForm.jsx';
import RequestItemForm from '../components/requests/RequestItemForm.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useRequest } from '../hooks/useRequests.js';
import { useResource } from '../hooks/useResource.js';
import { getCategories } from '../services/categoryService.js';
import { requestService } from '../services/requestService.js';
import { getRequestId } from '../utils/formatters.js';

const statuses = ['draft', 'submitted', 'processing', 'completed', 'cancelled'];

export default function RequestDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { request, loading, error, refresh } = useRequest(id);
  const categoriesResult = useResource(getCategories);
  const [modal, setModal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const notify = useToast();

  async function mutate(action, message, closeModal = true) {
    setSubmitting(true);
    try {
      await action();
      if (message) notify(message);
      if (closeModal) setModal('');
      await refresh();
    } catch (mutationError) {
      notify(mutationError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteRequest() {
    if (!window.confirm('Delete this procurement request? This action cannot be undone.')) return;
    setSubmitting(true);
    try {
      await requestService.remove(id);
      notify('Procurement request deleted.');
      navigate('/requests');
    } catch (deleteError) {
      notify(deleteError.message, 'error');
      setSubmitting(false);
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Remove "${item.productName}" from this request?`)) return;
    await mutate(() => requestService.removeItem(id, item._id || item.id), 'Request item removed.', false);
  }

  if (loading) return <LoadingState label="Loading request details…" />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!request) return <ErrorState message="This procurement request could not be found." onRetry={refresh} />;

  const selectedItem = modal.startsWith('edit-item:')
    ? request.items?.find((item) => (item._id || item.id) === modal.slice('edit-item:'.length))
    : null;

  return (
    <>
      <PageHeader
        action={
          <div className="detail-actions">
            <Button onClick={() => setModal('edit')} variant="secondary"><Edit3 size={16} /> Edit</Button>
            <Button disabled={submitting} onClick={deleteRequest} variant="danger"><Trash2 size={16} /> Delete</Button>
          </div>
        }
        description={<Link className="back-link" to="/requests"><ArrowLeft size={15} /> All requests</Link>}
        title={request.title || 'Untitled request'}
      />
      <div className="detail-toolbar">
        <label className="status-control"><span>Update status</span>
          <select
            disabled={submitting}
            onChange={(event) => mutate(() => requestService.updateStatus(id, event.target.value), 'Request status updated.', false)}
            value={request.status}
          >
            {statuses.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
          </select>
        </label>
        <Button onClick={() => setModal('add-item')} variant="secondary"><Plus size={16} /> Add item</Button>
      </div>
      <RequestDetails categories={categoriesResult.data || []} request={request} />
      {modal === 'edit' && (
        <Modal onClose={() => setModal('')} title="Edit procurement request">
          {categoriesResult.loading ? (
            <LoadingState label="Loading categories…" />
          ) : categoriesResult.error ? (
            <ErrorState message={categoriesResult.error} onRetry={categoriesResult.refresh} />
          ) : (
            <RequestForm
              categories={categoriesResult.data || []}
              onCancel={() => setModal('')}
              onSubmit={(payload) => mutate(() => requestService.update(getRequestId(request), payload), 'Request updated.')}
              request={request}
              submitting={submitting}
            />
          )}
        </Modal>
      )}
      {modal === 'add-item' && (
        <Modal onClose={() => setModal('')} title="Add request item">
          {categoriesResult.loading ? (
            <LoadingState label="Loading categories…" />
          ) : categoriesResult.error ? (
            <ErrorState message={categoriesResult.error} onRetry={categoriesResult.refresh} />
          ) : (
            <RequestItemForm
              categories={categoriesResult.data || []}
              onCancel={() => setModal('')}
              onSubmit={(payload) => mutate(() => requestService.addItem(id, payload), 'Item added.')}
              submitting={submitting}
            />
          )}
        </Modal>
      )}
      {selectedItem && (
        <Modal onClose={() => setModal('')} title="Edit request item">
          {categoriesResult.loading ? (
            <LoadingState label="Loading categories…" />
          ) : categoriesResult.error ? (
            <ErrorState message={categoriesResult.error} onRetry={categoriesResult.refresh} />
          ) : (
            <RequestItemForm
              categories={categoriesResult.data || []}
              item={selectedItem}
              onCancel={() => setModal('')}
              onSubmit={(payload) => mutate(() => requestService.updateItem(id, selectedItem._id || selectedItem.id, payload), 'Item updated.')}
              submitting={submitting}
            />
          )}
        </Modal>
      )}
      {request.items?.length > 0 && (
        <div className="item-actions-list">
          <span className="sr-only">Item actions</span>
          {request.items.map((item) => (
            <span key={item._id || item.id} className="item-action-group">
              <button className="subtle-link" onClick={() => setModal(`edit-item:${item._id || item.id}`)} type="button"><Edit3 size={14} /> Edit {item.productName}</button>
              <button className="subtle-link subtle-link--danger" onClick={() => deleteItem(item)} type="button"><Trash2 size={14} /> Remove</button>
            </span>
          ))}
        </div>
      )}
    </>
  );
}
