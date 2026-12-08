import { useCallback, useState } from 'react';
import { ArrowLeft, Download } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import {
  downloadAttachment,
  getInboundEmail,
  reviewInboundEmail,
} from '../services/emailService.js';
import { getRfqs } from '../services/rfqService.js';
import { formatDate } from '../utils/formatters.js';
import { getId } from '../utils/entities.js';
import { privilegedEmailMessage } from '../utils/privilegedEmail.js';
import { useAuth } from '../context/AuthContext.jsx';

const responseTypes = ['quotation', 'clarification', 'no_stock', 'alternative_offered', 'declined', 'delivery_information', 'general_response', 'automated_response', 'unknown'];

export default function InboundEmailDetail() {
  const { id } = useParams();
  const { hasPermission } = useAuth();
  const canViewRfqs = hasPermission('rfq:view');
  const canSyncInbox = hasPermission('email:sync');
  const loadInboundEmail = useCallback(({ id: emailId }) => getInboundEmail(emailId), []);
  const loadRfqs = useCallback(() => (canViewRfqs ? getRfqs() : Promise.resolve([])), [canViewRfqs]);
  const emailResult = useResource(loadInboundEmail, { id });
  const rfqsResult = useResource(loadRfqs);
  const [responseType, setResponseType] = useState('');
  const [rfqId, setRfqId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const notify = useToast();

  async function saveReview(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await reviewInboundEmail(id, {
        ...(responseType ? { responseType } : {}),
        rfqId: rfqId === 'unmatched' ? null : rfqId || undefined,
      });
      notify('Inbound email review saved.');
      await emailResult.refresh();
    } catch (error) {
      notify(privilegedEmailMessage(error, 'Reviewing the inbound email'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function download(attachment) {
    try {
      const result = await downloadAttachment(getId(attachment));
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      notify(privilegedEmailMessage(error, 'Attachment download'), 'error');
    }
  }

  if (emailResult.loading || rfqsResult.loading) return <LoadingState label="Loading inbound email…" />;
  const error = emailResult.error || rfqsResult.error;
  if (error) return <ErrorState message={error} onRetry={() => { emailResult.refresh(); rfqsResult.refresh(); }} />;

  const email = emailResult.data;
  const rfqs = Array.isArray(rfqsResult.data) ? rfqsResult.data : [];
  if (!email) return <ErrorState message="This inbound email could not be found." />;

  return (
    <>
      <PageHeader
        action={<Link className="button button--secondary" to="/emails/inbox"><ArrowLeft size={16} /> Inbox</Link>}
        description={formatDate(email.receivedAt)}
        title={email.subject || '(No subject)'}
      />
      <div className="rfq-preview-grid">
        <section className="panel rfq-text-preview">
          <div className="panel__header"><div><h2>Email</h2><p>{email.from}</p></div></div>
          {email.html ? (
            <iframe className="email-html-preview" sandbox="" srcDoc={email.html} title="Inbound HTML email" />
          ) : (
            <pre>{email.text || 'No plain-text body.'}</pre>
          )}
          {email.attachments?.length > 0 && (
            <div className="attachment-list">
              {email.attachments.map((attachment) => (
                <button className="subtle-link" key={getId(attachment)} onClick={() => download(attachment)} type="button">
                  <Download size={14} /> {attachment.filename} · {attachment.mimeType}
                </button>
              ))}
            </div>
          )}
        </section>
        {canSyncInbox && (
          <section className="panel rfq-composer">
            <div className="panel__header"><div><h2>Review and link</h2><p>Classify or connect this supplier response.</p></div></div>
            <form className="form-stack" onSubmit={saveReview}>
              <label className="field"><span>Response type</span>
                <select value={responseType} onChange={(event) => setResponseType(event.target.value)}>
                  <option value="">Keep current ({email.responseType?.replaceAll('_', ' ')})</option>
                  {responseTypes.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
                </select>
              </label>
              {canViewRfqs && <label className="field"><span>Link to RFQ</span>
                <select value={rfqId} onChange={(event) => setRfqId(event.target.value)}>
                  <option value="">Keep current link</option>
                  <option value="unmatched">Mark unmatched / remove link</option>
                  {rfqs.map((rfq) => (
                    <option key={getId(rfq)} value={getId(rfq)}>
                      {rfq.rfqNumber} · Revision {rfq.revisionNumber || 1} · {rfq.supplier?.companyName || 'Supplier'}
                    </option>
                  ))}
                </select>
              </label>}
              <div className="review-summary">
                <span>Processing status</span>
                <strong>{email.processingStatus?.replaceAll('_', ' ')}</strong>
                {email.classificationNotes && <p>{email.classificationNotes}</p>}
              </div>
              <div className="form-actions">
                <Button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save review'}</Button>
              </div>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
