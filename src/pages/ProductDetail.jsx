import { useState } from 'react';
import { ArrowLeft, Edit3, Plus, Trash2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import ProductForm from '../components/products/ProductForm.jsx';
import SupplierListingForm from '../components/products/SupplierListingForm.jsx';
import CategoryPath from '../components/categories/CategoryPath.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import { getCategories } from '../services/categoryService.js';
import {
  addSupplierListing,
  getProduct,
  removeSupplierListing,
  updateProduct,
  updateProductStatus,
  updateSupplierListing,
} from '../services/productService.js';
import { getAllSuppliers } from '../services/supplierService.js';
import { getId, getSupplierName } from '../utils/entities.js';
import { formatDate } from '../utils/formatters.js';

const loadProduct = ({ id }) => getProduct(id);

export default function ProductDetail() {
  const { id } = useParams();
  const [modal, setModal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const notify = useToast();
  const productResult = useResource(loadProduct, { id });
  const categoriesResult = useResource(getCategories);
  const suppliersResult = useResource(getAllSuppliers);
  const product = productResult.data;
  const categories = categoriesResult.data || [];
  const suppliers = suppliersResult.data || [];

  function retry() {
    productResult.refresh();
    categoriesResult.refresh();
    suppliersResult.refresh();
  }

  async function mutate(action, message, closeModal = true) {
    setSubmitting(true);
    try {
      await action();
      notify(message);
      if (closeModal) setModal('');
      await productResult.refresh();
    } catch (mutationError) {
      notify(mutationError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function removeListing(listing) {
    if (!window.confirm(`Remove the supplier listing for ${getSupplierName(listing.supplier)}?`)) return;
    await mutate(
      () => removeSupplierListing(id, listing._id),
      'Supplier listing removed.',
      false,
    );
  }

  if (productResult.loading || categoriesResult.loading || suppliersResult.loading) {
    return <LoadingState label="Loading product details…" />;
  }
  const error = productResult.error || categoriesResult.error || suppliersResult.error;
  if (error) return <ErrorState message={error} onRetry={retry} />;
  if (!product) return <ErrorState message="This product could not be found." onRetry={retry} />;

  const selectedListing = modal.startsWith('edit-listing:')
    ? product.supplierListings?.find((listing) => listing._id === modal.slice('edit-listing:'.length))
    : null;
  const supplierIds = product.supplierListings?.map((listing) => getId(listing.supplier)) || [];

  return (
    <>
      <PageHeader
        action={<div className="detail-actions">
          <Button disabled={submitting} onClick={() => mutate(
            () => updateProductStatus(id, !product.isActive),
            `Product ${product.isActive ? 'deactivated' : 'activated'}.`,
            false,
          )} variant="secondary">{product.isActive ? 'Deactivate' : 'Activate'}</Button>
          <Button onClick={() => setModal('edit')} variant="secondary"><Edit3 size={16} /> Edit product</Button>
        </div>}
        description={<Link className="back-link" to="/products"><ArrowLeft size={15} /> Product catalogue</Link>}
        title={product.name}
      />
      <div className="product-detail-grid">
        <section className="panel detail-overview">
          <div className="detail-overview__top">
            <span className="detail-icon">{product.name?.slice(0, 1).toUpperCase()}</span>
            <span className={`status-badge ${product.isActive ? 'status-badge--completed' : 'status-badge--cancelled'}`}><span />{product.isActive ? 'Active' : 'Inactive'}</span>
          </div>
          <h2>{product.name}</h2>
          <p className="detail-description">{product.description || 'No description provided.'}</p>
          <div className="detail-meta">
            <span>Category · <CategoryPath categoryId={product.category} categories={categories} /></span>
            <span>Base unit · {product.baseUnit}</span>
            {product.sku && <span>SKU · {product.sku}</span>}
            <span>Created {formatDate(product.createdAt)} · Updated {formatDate(product.updatedAt)}</span>
          </div>
          {product.specifications !== undefined && product.specifications !== null && (
            <div className="profile-notes"><span>Specifications</span><pre className="json-display">{JSON.stringify(product.specifications, null, 2)}</pre></div>
          )}
          {product.notes && <div className="profile-notes"><span>Notes</span><p>{product.notes}</p></div>}
        </section>
        <section className="panel listing-panel">
          <div className="panel__header">
            <div><h2>Supplier listings</h2><p>{product.supplierListings?.length || 0} suppliers</p></div>
            <Button disabled={supplierIds.length >= suppliers.length} onClick={() => setModal('add-listing')} size="small"><Plus size={15} /> Add listing</Button>
          </div>
          {product.supplierListings?.length ? (
            <div className="supplier-listing-list">
              {product.supplierListings.map((listing) => (
                <article className="supplier-listing" key={listing._id}>
                  <div className="supplier-listing__top">
                    <span className="workspace-avatar workspace-avatar--light">{getSupplierName(listing.supplier).slice(0, 1).toUpperCase()}</span>
                    <div className="supplier-listing__title">
                      <strong>{getSupplierName(listing.supplier)}</strong>
                      <small>{listing.supplierProductCode || 'No supplier product code'}</small>
                    </div>
                    <span className={`status-badge ${listing.isActive ? 'status-badge--completed' : 'status-badge--cancelled'}`}><span />{listing.isActive ? 'Active' : 'Inactive'}</span>
                  </div>
                  <div className="listing-facts">
                    <span><small>Supplier unit</small><strong>{listing.unit}</strong></span>
                    {listing.packaging && <span><small>Packaging</small><strong>{listing.packaging}</strong></span>}
                    {listing.minimumOrderQuantity !== undefined && <span><small>Minimum order</small><strong>{listing.minimumOrderQuantity}</strong></span>}
                    {listing.leadTimeDays !== undefined && <span><small>Lead time</small><strong>{listing.leadTimeDays} days</strong></span>}
                  </div>
                  {listing.notes && <p className="detail-item__notes">{listing.notes}</p>}
                  <div className="listing-actions">
                    <button className="subtle-link" onClick={() => setModal(`edit-listing:${listing._id}`)} type="button"><Edit3 size={14} /> Edit listing</button>
                    <button className="subtle-link subtle-link--danger" disabled={submitting} onClick={() => removeListing(listing)} type="button"><Trash2 size={14} /> Remove</button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              action={suppliers.length ? <Button onClick={() => setModal('add-listing')} size="small"><Plus size={15} /> Add supplier listing</Button> : null}
              description={suppliers.length ? 'Add supplier-specific ordering details for this product.' : 'Register a supplier before adding a listing.'}
              title="No supplier listings"
            />
          )}
        </section>
      </div>
      {modal === 'edit' && (
        <Modal onClose={() => setModal('')} size="large" title="Edit product">
          <ProductForm
            categories={categories}
            onCancel={() => setModal('')}
            onSubmit={(payload) => mutate(() => updateProduct(id, payload), 'Product updated.')}
            product={product}
            submitting={submitting}
            suppliers={suppliers}
          />
        </Modal>
      )}
      {modal === 'add-listing' && (
        <Modal onClose={() => setModal('')} title="Add supplier listing">
          <SupplierListingForm
            categories={categories}
            excludedSupplierIds={supplierIds}
            productCategoryId={getId(product.category)}
            onCancel={() => setModal('')}
            onSubmit={(payload) => mutate(() => addSupplierListing(id, payload), 'Supplier listing added.')}
            suppliers={suppliers}
            submitting={submitting}
          />
        </Modal>
      )}
      {selectedListing && (
        <Modal onClose={() => setModal('')} title="Edit supplier listing">
          <SupplierListingForm
            categories={categories}
            excludedSupplierIds={supplierIds.filter((supplierId) => supplierId !== getId(selectedListing.supplier))}
            listing={selectedListing}
            productCategoryId={getId(product.category)}
            onCancel={() => setModal('')}
            onSubmit={(payload) => mutate(() => updateSupplierListing(id, selectedListing._id, payload), 'Supplier listing updated.')}
            suppliers={suppliers}
            submitting={submitting}
          />
        </Modal>
      )}
    </>
  );
}
