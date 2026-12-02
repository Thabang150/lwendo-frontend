import { Box, CalendarDays, Clock3, FileText } from 'lucide-react';
import { formatDate } from '../../utils/formatters.js';
import { getCategoryPath } from '../../utils/categories.js';
import { getId } from '../../utils/entities.js';
import RequestStatusBadge from './RequestStatusBadge.jsx';

function getItemCategoryLabel(category, categories) {
  if (!category) return 'Category not assigned';

  const path = getCategoryPath(category, categories);
  if (path.length) {
    return path.map((entry) => entry.name).join(' → ');
  }

  if (typeof category === 'object' && category.name) {
    return category.name;
  }

  return getId(category) ? 'Category unavailable' : 'Category not assigned';
}

export default function RequestDetails({ request, categories = [] }) {
  return (
    <div className="request-detail">
      <section className="panel detail-overview">
        <div className="detail-overview__top">
          <span className="detail-icon"><FileText size={21} /></span>
          <RequestStatusBadge status={request.status} />
        </div>
        <h2>{request.title || 'Untitled request'}</h2>
        <p className="detail-description">{request.description || 'No description provided.'}</p>
        <div className="detail-meta">
          <span><CalendarDays size={15} /> Created {formatDate(request.createdAt)}</span>
          <span><Clock3 size={15} /> Updated {formatDate(request.updatedAt)}</span>
        </div>
      </section>
      <section className="panel detail-items">
        <div className="panel__header">
          <div><h2>Request items</h2><p>{request.items?.length || 0} items in this request</p></div>
        </div>
        {request.items?.length ? (
          <div className="detail-item-list">
            {request.items.map((item, index) => (
              <article className="detail-item" key={item._id || item.id || `${item.productName}-${index}`}>
                <span className="detail-item__icon"><Box size={18} /></span>
                <div className="detail-item__body">
                  <div className="detail-item__heading"><strong>{item.productName}</strong><span>{item.quantity} {item.unit}</span></div>
                  <p className="detail-item__category">
                    <span>Category</span>
                    {getItemCategoryLabel(item.category, categories)}
                  </p>
                  {item.specifications && typeof item.specifications === 'object' && Object.keys(item.specifications).length > 0 && (
                    <dl className="spec-display">
                      {Object.entries(item.specifications).map(([key, value]) => (
                        <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>
                      ))}
                    </dl>
                  )}
                  {item.notes && <p className="detail-item__notes">{item.notes}</p>}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="items-empty">No items have been added to this request yet.</div>
        )}
      </section>
    </div>
  );
}
