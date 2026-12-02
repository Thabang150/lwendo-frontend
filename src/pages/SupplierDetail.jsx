import { useState } from 'react';
import { ArrowLeft, Edit3, MapPin, Mail, Phone } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import SupplierForm from '../components/suppliers/SupplierForm.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import { getCategories } from '../services/categoryService.js';
import { getSupplier, updateSupplier, updateSupplierStatus } from '../services/supplierService.js';
import { getId } from '../utils/entities.js';
import { formatDate } from '../utils/formatters.js';

const loadSupplier = ({ id }) => getSupplier(id);

export default function SupplierDetail() {
  const { id } = useParams();
  const [editOpen, setEditOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const notify = useToast();
  const supplierResult = useResource(loadSupplier, { id });
  const categoriesResult = useResource(getCategories);
  const supplier = supplierResult.data;
  const categories = categoriesResult.data || [];

  async function submit(payload) {
    setSubmitting(true);
    try {
      await updateSupplier(id, payload);
      notify('Supplier updated.');
      setEditOpen(false);
      await supplierResult.refresh();
    } catch (updateError) {
      notify(updateError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive() {
    setSubmitting(true);
    try {
      await updateSupplierStatus(id, !supplier.isActive);
      notify(`Supplier ${supplier.isActive ? 'deactivated' : 'activated'}.`);
      await supplierResult.refresh();
    } catch (statusError) {
      notify(statusError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (supplierResult.loading || categoriesResult.loading) return <LoadingState label="Loading supplier profile…" />;
  if (supplierResult.error) return <ErrorState message={supplierResult.error} onRetry={() => supplierResult.refresh()} />;
  if (categoriesResult.error) return <ErrorState message={categoriesResult.error} onRetry={() => categoriesResult.refresh()} />;
  if (!supplier) return <ErrorState message="This supplier could not be found." onRetry={() => supplierResult.refresh()} />;

  const address = supplier.address || {};
  const addressText = [
    address.street,
    address.suburb,
    address.city,
    address.province,
    address.postalCode,
    address.country,
  ].filter(Boolean).join(', ');

  return (
    <>
      <PageHeader
        action={<div className="detail-actions">
          <Button disabled={submitting} onClick={toggleActive} variant="secondary">{supplier.isActive ? 'Deactivate' : 'Activate'}</Button>
          <Button onClick={() => setEditOpen(true)} variant="secondary"><Edit3 size={16} /> Edit supplier</Button>
        </div>}
        description={<Link className="back-link" to="/suppliers"><ArrowLeft size={15} /> All suppliers</Link>}
        title={supplier.companyName}
      />
      <div className="supplier-detail-grid">
        <section className="panel detail-overview">
          <div className="detail-overview__top">
            <span className="detail-icon">{supplier.companyName?.slice(0, 1).toUpperCase()}</span>
            <span className={`status-badge ${supplier.isActive ? 'status-badge--completed' : 'status-badge--cancelled'}`}><span />{supplier.isActive ? 'Active' : 'Inactive'}</span>
          </div>
          <h2>{supplier.tradingName || supplier.companyName}</h2>
          <p className="detail-description">{supplier.registrationNumber ? `Registration ${supplier.registrationNumber}` : 'Supplier profile'}</p>
          <div className="detail-meta">
            {supplier.email && <span><Mail size={15} /> {supplier.email}</span>}
            {supplier.phone && <span><Phone size={15} /> {supplier.phone}</span>}
            {addressText && <span><MapPin size={15} /> {addressText}</span>}
            <span>Created {formatDate(supplier.createdAt)} · Updated {formatDate(supplier.updatedAt)}</span>
          </div>
          {supplier.vatNumber && <div className="profile-fact"><span>VAT number</span><strong>{supplier.vatNumber}</strong></div>}
          {supplier.website && <div className="profile-fact"><span>Website</span><a href={supplier.website} rel="noreferrer" target="_blank">{supplier.website}</a></div>}
          {supplier.notes && <div className="profile-notes"><span>Notes</span><p>{supplier.notes}</p></div>}
        </section>
        <section className="panel">
          <div className="panel__header"><div><h2>Categories</h2><p>{supplier.categories?.length || 0} assigned</p></div></div>
          <div className="profile-chip-list">
            {supplier.categories?.length ? supplier.categories.map((categoryId) => {
              const found = categories.find((entry) => entry._id === getId(categoryId));
              return <span className="profile-chip" key={getId(categoryId)}>{found?.name || 'Category unavailable'}</span>;
            }) : <p className="items-empty">No categories assigned.</p>}
          </div>
          <div className="panel__header panel__header--secondary"><div><h2>Contact persons</h2><p>{supplier.contacts?.length || 0} contacts</p></div></div>
          {supplier.contacts?.length ? supplier.contacts.map((contact, index) => (
            <article className="contact-card" key={contact._id || `${contact.name}-${index}`}>
              <span className="workspace-avatar workspace-avatar--light">{contact.name?.slice(0, 1).toUpperCase()}</span>
              <div><strong>{contact.name}</strong><small>{contact.position || 'Contact person'}</small>
                {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
                {contact.phone && <a href={`tel:${contact.phone}`}>{contact.phone}</a>}
              </div>
            </article>
          )) : <p className="items-empty">No contact persons added.</p>}
        </section>
      </div>
      {editOpen && (
        <Modal onClose={() => setEditOpen(false)} size="large" title="Edit supplier">
          <SupplierForm
            categories={categories}
            onCancel={() => setEditOpen(false)}
            onSubmit={submit}
            submitting={submitting}
            supplier={supplier}
          />
        </Modal>
      )}
    </>
  );
}
