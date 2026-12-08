import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useResource } from '../hooks/useResource.js';
import { getOutgoingEmails } from '../services/emailService.js';
import { formatDate } from '../utils/formatters.js';
import { getId } from '../utils/entities.js';

const statuses = ['queued', 'sending', 'sent', 'delivered', 'bounced', 'complained', 'failed'];

export default function EmailHistory() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const params = useMemo(() => ({ page, limit: 25, ...(status ? { status } : {}) }), [page, status]);
  const result = useResource(getOutgoingEmails, params);
  const emails = result.data?.data || [];
  const pagination = result.data?.pagination;
  const filtered = emails.filter((email) => {
    const text = `${email.subject || ''} ${(email.intendedTo || email.to || []).join(' ')}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  return (
    <>
      <PageHeader description="Review outgoing RFQ delivery records and provider status." title="Outgoing email history" />
      <section className="panel requests-panel">
        <div className="list-toolbar">
          <div className="list-toolbar__title"><h2>Sent emails</h2><span>{pagination?.total ?? 0}</span></div>
          <div className="list-toolbar__controls">
            <label className="search-field"><Search size={17} />
              <input aria-label="Search outgoing emails" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search subject or recipient…" />
            </label>
            <label className="filter-field">
              <select aria-label="Filter outgoing email status" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
                <option value="">All statuses</option>
                {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
          </div>
        </div>
        {result.loading ? <LoadingState label="Loading email history…" /> : result.error ? (
          <ErrorState message={result.error} onRetry={result.refresh} />
        ) : filtered.length ? (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Subject</th><th>Recipient</th><th>RFQ</th><th>Status</th><th>Sent</th><th><span className="sr-only">Action</span></th></tr></thead>
                <tbody>
                  {filtered.map((email) => (
                    <tr key={getId(email)}>
                      <td><strong>{email.subject || '(No subject)'}</strong></td>
                      <td>{(email.intendedTo || email.to || []).join(', ') || '—'}</td>
                      <td>{email.rfq?.rfqNumber || '—'}{email.rfqRevisionNumber ? ` · Revision ${email.rfqRevisionNumber}` : ''}</td>
                      <td><span className="status-badge">{email.status}</span></td>
                      <td>{formatDate(email.sentAt || email.createdAt)}</td>
                      <td className="table-action">{email.rfq?._id ? <Link className="text-link" to={`/rfqs/${getId(email.rfq)}`}>View RFQ <ArrowUpRight size={15} /></Link> : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination-bar">
              <span>{pagination?.total || 0} messages</span>
              <div>
                <Button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} size="small" variant="secondary">Previous</Button>
                <span>Page {pagination?.page || page} of {Math.max(pagination?.totalPages || 1, 1)}</span>
                <Button disabled={!pagination || page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} size="small" variant="secondary">Next</Button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState title="No outgoing email records" description="Sent RFQ delivery records will appear here." />
        )}
      </section>
    </>
  );
}
