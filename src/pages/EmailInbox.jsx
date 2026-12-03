import { useMemo, useState } from 'react';
import { ArrowUpRight, RefreshCw, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import { getInboundEmails, synchronizeInbox } from '../services/emailService.js';
import { formatDate } from '../utils/formatters.js';
import { getId } from '../utils/entities.js';
import { privilegedEmailMessage } from '../utils/privilegedEmail.js';
import { useAuth } from '../context/AuthContext.jsx';

const processingStatuses = ['unprocessed', 'classified', 'requires_review', 'reviewed', 'linked'];
const responseTypes = ['quotation', 'clarification', 'no_stock', 'alternative_offered', 'declined', 'delivery_information', 'general_response', 'automated_response', 'unknown'];

export default function EmailInbox() {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [processingStatus, setProcessingStatus] = useState('');
  const [responseType, setResponseType] = useState('');
  const [syncing, setSyncing] = useState(false);
  const notify = useToast();
  const { hasPermission } = useAuth();
  const canSync = hasPermission('email:sync');
  const params = useMemo(() => ({
    page,
    limit: 25,
    ...(processingStatus ? { processingStatus } : {}),
    ...(responseType ? { responseType } : {}),
  }), [page, processingStatus, responseType]);
  const result = useResource(getInboundEmails, params);
  const emails = result.data?.data || [];
  const pagination = result.data?.pagination;
  const filtered = emails.filter((email) => {
    const text = `${email.subject || ''} ${email.from || ''} ${email.supplier?.companyName || ''}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  async function syncInbox() {
    setSyncing(true);
    try {
      const sync = await synchronizeInbox();
      notify(`Inbox synchronized: ${sync.imported || 0} imported, ${sync.duplicates || 0} duplicates.`);
      setPage(1);
      await result.refresh();
    } catch (error) {
      notify(privilegedEmailMessage(error, 'Inbox synchronisation'), 'error');
    } finally {
      setSyncing(false);
    }
  }

  return (
    <>
      <PageHeader
        action={canSync && <Button disabled={syncing} onClick={syncInbox}><RefreshCw size={16} /> {syncing ? 'Synchronizing…' : 'Synchronize inbox'}</Button>}
        description="Review supplier replies and manually resolve unmatched emails."
        title="Supplier inbox"
      />
      <section className="panel requests-panel">
        <div className="list-toolbar">
          <div className="list-toolbar__title"><h2>Inbound emails</h2><span>{pagination?.total ?? 0}</span></div>
          <div className="list-toolbar__controls">
            <label className="search-field"><Search size={17} />
              <input aria-label="Search inbound emails" onChange={(event) => setQuery(event.target.value)} placeholder="Search sender or subject…" value={query} />
            </label>
            <label className="filter-field">
              <select aria-label="Filter inbound email processing status" value={processingStatus} onChange={(event) => { setPage(1); setProcessingStatus(event.target.value); }}>
                <option value="">All processing statuses</option>
                {processingStatuses.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
              </select>
            </label>
            <label className="filter-field">
              <select aria-label="Filter inbound email response type" value={responseType} onChange={(event) => { setPage(1); setResponseType(event.target.value); }}>
                <option value="">All response types</option>
                {responseTypes.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
              </select>
            </label>
          </div>
        </div>
        {result.loading ? <LoadingState label="Loading inbound emails…" /> : result.error ? (
          <ErrorState message={result.error} onRetry={result.refresh} />
        ) : filtered.length ? (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Email</th><th>Supplier</th><th>Response</th><th>Status</th><th>Received</th><th><span className="sr-only">Action</span></th></tr></thead>
                <tbody>
                  {filtered.map((email) => (
                    <tr key={getId(email)}>
                      <td><strong>{email.subject || '(No subject)'}</strong><small className="table-subtext">{email.from}</small></td>
                      <td>{email.supplier?.companyName || 'Unmatched'}</td>
                      <td>{email.responseType?.replaceAll('_', ' ') || 'unknown'}</td>
                      <td><span className="status-badge">{email.processingStatus?.replaceAll('_', ' ')}</span></td>
                      <td>{formatDate(email.receivedAt)}</td>
                      <td className="table-action"><Link className="text-link" to={`/emails/inbox/${getId(email)}`}>View <ArrowUpRight size={15} /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination-bar">
              <span>Showing {pagination?.total ? ((pagination.page - 1) * pagination.limit) + 1 : 0}–{Math.min(pagination?.page * pagination?.limit || 0, pagination?.total || 0)} of {pagination?.total || 0}</span>
              <div>
                <Button disabled={page <= 1 || result.loading} onClick={() => setPage((value) => value - 1)} size="small" variant="secondary">Previous</Button>
                <span>Page {pagination?.page || page} of {Math.max(pagination?.totalPages || 1, 1)}</span>
                <Button disabled={!pagination || page >= pagination.totalPages || result.loading} onClick={() => setPage((value) => value + 1)} size="small" variant="secondary">Next</Button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState
            action={canSync && <Button onClick={syncInbox} disabled={syncing}><RefreshCw size={16} /> Synchronize inbox</Button>}
            description="Synchronize the configured mailbox to import supplier replies."
            title="No inbound emails"
          />
        )}
      </section>
    </>
  );
}
