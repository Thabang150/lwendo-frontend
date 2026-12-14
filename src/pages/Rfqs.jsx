import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Plus, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import RfqGenerationDiagnostics from '../components/RfqGenerationDiagnostics.js';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import { getRequests } from '../services/requestService.js';
import { generateRfqs, getRfqs } from '../services/rfqService.js';
import { formatDate } from '../utils/formatters.js';
import { getId } from '../utils/entities.js';
import { privilegedEmailMessage } from '../utils/privilegedEmail.js';
import { getRfqGenerationDiagnostics } from '../utils/rfqGenerationDiagnostics.js';
import { useAuth } from '../context/AuthContext.jsx';

const statuses = ['draft', 'ready', 'sending', 'sent', 'partially_responded', 'responded', 'action_required', 'closed', 'cancelled'];

function logRfqUi(event, fields = {}, level = 'info') {
  const logger = console[level] || console.info;
  logger(`[RFQ_UI] ${JSON.stringify({ event, ...fields })}`);
}

export default function Rfqs() {
  const rfqsResult = useResource(getRfqs);
  const requestsResult = useResource(getRequests);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [generateOpen, setGenerateOpen] = useState(false);
  const [requestId, setRequestId] = useState('');
  const [deadline, setDeadline] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [generationDiagnostics, setGenerationDiagnostics] = useState([]);
  const notify = useToast();
  const { hasPermission } = useAuth();
  const canManageRfqs = hasPermission('rfq:manage');
  const pageLoadLogged = useRef(false);

  const rfqs = Array.isArray(rfqsResult.data) ? rfqsResult.data : [];
  const requests = Array.isArray(requestsResult.data) ? requestsResult.data : [];
  const searchActive = Boolean(query.trim());
  const filtered = useMemo(() => rfqs.filter((rfq) => {
    const supplier = rfq.supplier?.companyName || rfq.supplier?.tradingName || '';
    const requestTitle = rfq.procurementRequest?.title || '';
    const text = `${rfq.rfqNumber || ''} ${supplier} ${requestTitle}`.toLowerCase();
    return text.includes(query.trim().toLowerCase()) && (!status || rfq.status === status);
  }), [rfqs, query, status]);

  useEffect(() => {
    if (pageLoadLogged.current) return;
    pageLoadLogged.current = true;
    logRfqUi('RFQ_PAGE_LOADED');
  }, []);

  useEffect(() => {
    logRfqUi('RFQ_LIST_RENDERED', {
      rfqCountReturned: rfqs.length,
      rfqCountRendered: filtered.length,
      searchActive,
      statusFilter: status || 'all',
    });
  }, [filtered.length, rfqs.length, searchActive, status]);

  function openGenerateModal() {
    logRfqUi('GENERATE_BUTTON_CLICKED', {
      selectedProcurementRequestId: requestId || null,
    });
    setGenerationDiagnostics([]);
    setGenerateOpen(true);
  }

  async function generate(event) {
    event.preventDefault();
    if (!requestId) return;
    logRfqUi('GENERATION_FORM_SUBMITTED', {
      procurementRequestId: requestId,
    });
    setSubmitting(true);
    setGenerationDiagnostics([]);
    try {
      const result = await generateRfqs(requestId, deadline);
      notify(
        result.alreadyGenerated
          ? 'Existing RFQ drafts loaded.'
          : `${result.rfqs?.length || 0} RFQ drafts generated.`,
      );
      setGenerateOpen(false);
      logRfqUi('RFQ_LIST_REFRESH_STARTED', {
        procurementRequestId: requestId,
      });
      const refreshedRfqs = await rfqsResult.refresh();
      logRfqUi('RFQ_LIST_REFRESH_COMPLETED', {
        procurementRequestId: requestId,
        success: Array.isArray(refreshedRfqs),
        rfqCountReturned: Array.isArray(refreshedRfqs)
          ? refreshedRfqs.length
          : null,
      });
    } catch (error) {
      const level = Number.isInteger(error?.status) && error.status < 500
        ? 'warn'
        : 'error';
      logRfqUi('GENERATION_UI_FAILED', {
        procurementRequestId: requestId,
        errorName: error?.causeName || error?.name || 'Error',
        failureType: error?.name === 'AbortError'
          ? 'aborted'
          : Number.isInteger(error?.status)
            ? 'http'
            : 'network_or_client',
        httpStatus: Number.isInteger(error?.status) ? error.status : null,
        errorMessage: String(error?.message || 'RFQ generation failed').slice(0, 240),
        responseBodyReceived: Boolean(error?.responseBodyReceived),
        correlationId: error?.diagnostics?.correlationId || error?.headers?.correlationId,
        stage: error?.diagnostics?.stage || error?.headers?.stage,
        missingIndexes: error?.diagnostics?.missingIndexes,
        configuration: error?.diagnostics?.configuration,
        errorCode: error?.diagnostics?.errorCode,
      }, level);
      setGenerationDiagnostics(getRfqGenerationDiagnostics(error));
      notify(privilegedEmailMessage(error, 'RFQ generation'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const loading = rfqsResult.loading || requestsResult.loading;
  const error = rfqsResult.error || requestsResult.error;

  return (
    <>
      <PageHeader
        action={canManageRfqs && <Button onClick={openGenerateModal}><Plus size={17} /> Generate RFQs</Button>}
        description="Generate supplier drafts from submitted procurement requests."
        title="RFQs"
      />
      <section className="stats-grid stats-grid--rfq" aria-label="RFQ statistics">
        {[
          ['Draft', rfqs.filter((rfq) => rfq.status === 'draft').length],
          ['Ready', rfqs.filter((rfq) => rfq.status === 'ready').length],
          ['Sent', rfqs.filter((rfq) => ['sent', 'partially_responded', 'responded'].includes(rfq.status)).length],
          ['Action needed', rfqs.filter((rfq) => rfq.status === 'action_required').length],
        ].map(([label, value]) => (
          <article className="stat-card" key={label}>
            <div className="stat-card__label">{label}</div>
            <div className="stat-card__value">{value}</div>
          </article>
        ))}
      </section>
      <section className="panel requests-panel">
        <div className="list-toolbar">
          <div className="list-toolbar__title"><h2>RFQ list</h2><span>{rfqs.length}</span></div>
          <div className="list-toolbar__controls">
            <label className="search-field"><Search size={17} />
              <input aria-label="Search RFQs" onChange={(event) => setQuery(event.target.value)} placeholder="Search RFQs…" value={query} />
            </label>
            <label className="filter-field">
              <select aria-label="Filter RFQs by status" onChange={(event) => setStatus(event.target.value)} value={status}>
                <option value="">All statuses</option>
                {statuses.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
              </select>
            </label>
          </div>
        </div>
        {loading ? <LoadingState label="Loading RFQs…" /> : error ? (
          <ErrorState message={error} onRetry={() => { rfqsResult.refresh(); requestsResult.refresh(); }} />
        ) : filtered.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>RFQ</th><th>Revision</th><th>Procurement request</th><th>Supplier</th><th>Status</th><th>Updated</th><th><span className="sr-only">Action</span></th></tr></thead>
              <tbody>
                {filtered.map((rfq) => (
                  <tr key={getId(rfq)}>
                    <td><strong>{rfq.rfqNumber}</strong></td>
                    <td>Revision {rfq.revisionNumber || 1}{rfq.isCurrent === false || rfq.revisionStatus === 'superseded' ? ' · Historical' : ' · Current'}</td>
                    <td>{rfq.procurementRequest?.title || 'Procurement request unavailable'}</td>
                    <td>{rfq.supplierSnapshot?.companyName || rfq.supplierSnapshot?.tradingName || rfq.supplier?.companyName || rfq.supplier?.tradingName || 'Supplier unavailable'}</td>
                    <td><span className="status-badge">{rfq.status.replaceAll('_', ' ')}</span></td>
                    <td>{formatDate(rfq.updatedAt)}</td>
                    <td className="table-action"><Link className="text-link" to={`/rfqs/${getId(rfq)}`}>View <ArrowUpRight size={15} /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            action={canManageRfqs && <Button onClick={openGenerateModal}><Plus size={16} /> Generate RFQs</Button>}
            description="Generate RFQ drafts from a submitted procurement request."
            title="No RFQs found"
          />
        )}
      </section>
      {generateOpen && canManageRfqs && (
        <Modal onClose={() => setGenerateOpen(false)} title="Generate RFQ drafts">
          <form className="form-stack" onSubmit={generate}>
            <label className="field"><span>Procurement request <i>*</i></span>
              <select
                required
                value={requestId}
                onChange={(event) => {
                  const selectedRequestId = event.target.value;
                  setRequestId(selectedRequestId);
                  logRfqUi('PROCUREMENT_REQUEST_SELECTED', {
                    procurementRequestId: selectedRequestId || null,
                  });
                }}
              >
                <option value="">Select a request</option>
                {requests
                  .filter((request) => request.status === 'submitted')
                  .map((request) => (
                    <option key={getId(request)} value={getId(request)}>
                      {request.title} · {request.status}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field"><span>Response deadline</span>
              <input type="datetime-local" value={deadline} onChange={(event) => setDeadline(event.target.value)} />
            </label>
            <p className="field-hint">Only requests with status <strong>Submitted</strong> are shown. Generation creates RFQ drafts and identifies unmatched items without sending email.</p>
            <RfqGenerationDiagnostics items={generationDiagnostics} />
            <div className="form-actions">
              <Button variant="secondary" onClick={() => setGenerateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting || !requestId}>{submitting ? 'Generating…' : 'Generate drafts'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
