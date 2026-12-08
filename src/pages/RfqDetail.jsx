import { useCallback, useState } from 'react';
import { ArrowLeft, Download, Send } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import SupplierQuoteWorkspace from '../components/SupplierQuoteWorkspace.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useResource } from '../hooks/useResource.js';
import {
  getRfq,
  getRfqMessages,
  getRfqRevisionHistory,
  previewRfq,
  requestRfqRevision,
  sendRfq,
  updateRfq,
  updateRfqStatus,
} from '../services/rfqService.js';
import { downloadAttachment } from '../services/emailService.js';
import { formatDate } from '../utils/formatters.js';
import { getId } from '../utils/entities.js';
import { privilegedEmailMessage } from '../utils/privilegedEmail.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function RfqDetail() {
  const { id } = useParams();
  const loadRfq = useCallback(({ id: rfqId }) => getRfq(rfqId), []);
  const loadPreview = useCallback(({ id: rfqId }) => previewRfq(rfqId), []);
  const loadMessages = useCallback(({ id: rfqId }) => getRfqMessages(rfqId), []);
  const loadRevisions = useCallback(({ id: rfqId }) => getRfqRevisionHistory(rfqId), []);
  const rfqResult = useResource(loadRfq, { id });
  const previewResult = useResource(loadPreview, { id });
  const messagesResult = useResource(loadMessages, { id });
  const revisionsResult = useResource(loadRevisions, { id });
  const [tab, setTab] = useState('preview');
  const [subject, setSubject] = useState('');
  const [html, setHtml] = useState('');
  const [text, setText] = useState('');
  const [deadline, setDeadline] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sendConfirm, setSendConfirm] = useState(false);
  const [revisionModal, setRevisionModal] = useState(false);
  const [revisionReason, setRevisionReason] = useState('');
  const notify = useToast();
  const { hasPermission } = useAuth();
  const canManageRfqs = hasPermission('rfq:manage');
  const canSendEmail = hasPermission('email:send');
  const canViewInbox = hasPermission('inbox:view');
  const rfq = rfqResult.data;

  function syncDraft() {
    const preview = previewResult.data;
    setSubject(preview?.subject || rfq?.emailSubject || '');
    setHtml(preview?.html || rfq?.emailHtml || '');
    setText(preview?.text || rfq?.emailText || '');
    setDeadline(rfq?.responseDeadline ? new Date(rfq.responseDeadline).toISOString().slice(0, 16) : '');
  }

  async function saveDraft(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await updateRfq(id, {
        emailSubject: subject,
        emailHtml: html,
        emailText: text,
        ...(deadline ? { responseDeadline: new Date(deadline).toISOString() } : {}),
      });
      notify('RFQ draft saved.');
      await Promise.all([rfqResult.refresh(), previewResult.refresh()]);
    } catch (error) {
      notify(privilegedEmailMessage(error, 'Saving the RFQ draft'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmSend() {
    setSubmitting(true);
    try {
      const result = await sendRfq(id);
      notify(result.testMode
        ? 'RFQ send requested in test mode.'
        : 'RFQ send requested.');
      setSendConfirm(false);
      await Promise.all([rfqResult.refresh(), messagesResult.refresh(), previewResult.refresh()]);
    } catch (error) {
      notify(privilegedEmailMessage(error, 'Sending the RFQ'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function changeStatus(status) {
    setSubmitting(true);
    try {
      await updateRfqStatus(id, status);
      notify(`RFQ marked ${status.replaceAll('_', ' ')}.`);
      await rfqResult.refresh();
    } catch (error) {
      notify(privilegedEmailMessage(error, 'Changing the RFQ status'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function createRevision(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await requestRfqRevision(id, revisionReason);
      notify('Revision reconciliation completed. Any new revision is a draft and was not sent.');
      setRevisionModal(false);
      setRevisionReason('');
      await Promise.all([
        rfqResult.refresh(),
        previewResult.refresh(),
        revisionsResult.refresh(),
      ]);
    } catch (error) {
      notify(privilegedEmailMessage(error, 'Creating the RFQ revision'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function openPdf() {
    const attachmentId = getId(rfq?.pdfAttachment);
    if (!attachmentId) {
      notify('This RFQ has no PDF attachment metadata.', 'error');
      return;
    }
    try {
      const result = await downloadAttachment(attachmentId);
      const url = URL.createObjectURL(result.blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      notify(privilegedEmailMessage(error, 'PDF access'), 'error');
    }
  }

  async function downloadPdf() {
    const attachmentId = getId(rfq?.pdfAttachment);
    if (!attachmentId) {
      notify('This RFQ has no PDF attachment metadata.', 'error');
      return;
    }
    try {
      const result = await downloadAttachment(attachmentId);
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      notify(privilegedEmailMessage(error, 'PDF download'), 'error');
    }
  }

  if (rfqResult.loading || previewResult.loading || messagesResult.loading || revisionsResult.loading) {
    return <LoadingState label="Loading RFQ…" />;
  }
  const error = rfqResult.error || previewResult.error || messagesResult.error || revisionsResult.error;
  if (error) return <ErrorState message={error} onRetry={() => {
    rfqResult.refresh();
    previewResult.refresh();
    messagesResult.refresh();
    revisionsResult.refresh();
  }} />;
  if (!rfq) return <ErrorState message="This RFQ could not be found." />;

  const preview = previewResult.data;
  const outgoing = messagesResult.data?.outgoing || [];
  const incoming = messagesResult.data?.incoming || [];
  const isCurrentRevision = rfq.isCurrent !== false && rfq.revisionStatus !== 'superseded';
  const editable = canManageRfqs && isCurrentRevision && ['draft', 'ready'].includes(rfq.status);
  const revisions = Array.isArray(revisionsResult.data) ? revisionsResult.data : [];
  const canRequestRevision = canManageRfqs && isCurrentRevision &&
    ['sent', 'partially_responded', 'responded', 'action_required'].includes(rfq.status);

  return (
    <>
      <PageHeader
        action={<div className="detail-actions">
          <Button onClick={openPdf} variant="secondary"><Download size={16} /> PDF preview</Button>
          {canManageRfqs && <Button disabled={!editable || submitting} onClick={() => { syncDraft(); setTab('composer'); }} variant="secondary">Edit draft</Button>}
          {canManageRfqs && canRequestRevision && <Button disabled={submitting} onClick={() => setRevisionModal(true)} variant="secondary">Create revision</Button>}
          {canSendEmail && <Button disabled={!isCurrentRevision || !['draft', 'ready'].includes(rfq.status) || !rfq.emailSubject || !rfq.emailHtml || submitting} onClick={() => setSendConfirm(true)}><Send size={16} /> Send RFQ</Button>}
        </div>}
        description={<Link className="back-link" to="/rfqs"><ArrowLeft size={15} /> RFQ list</Link>}
        title={rfq.rfqNumber}
      />
      <section className="panel rfq-summary">
        <div><span>Supplier</span><strong>{rfq.supplierSnapshot?.companyName || rfq.supplierSnapshot?.tradingName || rfq.supplier?.companyName || 'Supplier unavailable'}</strong></div>
        <div><span>Request</span><strong>{rfq.procurementRequest?.title || 'Unavailable'}</strong></div>
        <div><span>Status</span><strong>{rfq.status.replaceAll('_', ' ')}</strong></div>
        <div><span>Revision</span><strong>Revision {rfq.revisionNumber || 1} · {isCurrentRevision ? 'Current' : 'Historical'}</strong></div>
        <div><span>Supplier selection</span><strong>{rfq.supplierSelectionStatus === 'unselected' ? 'No longer selected' : 'Selected'}</strong></div>
        <div><span>Response deadline</span><strong>{formatDate(rfq.responseDeadline)}</strong></div>
      </section>
      <section className="panel">
        <div className="panel__header"><div><h2>Revision history</h2><p>Supplier-facing RFQ versions; historical snapshots remain read-only.</p></div></div>
        <div className="email-record-list">
          {revisions.map((revision) => (
            <Link
              className="email-record email-record--link"
              key={getId(revision)}
              to={`/rfqs/${getId(revision)}`}
            >
              <strong>Revision {revision.revisionNumber || 1} · {revision.rfqNumber}</strong>
              <span>{revision.isCurrent === false || revision.revisionStatus === 'superseded' ? 'Historical / superseded' : 'Current'} · {revision.status.replaceAll('_', ' ')}</span>
              {revision.reasonForRevision && <small>{revision.reasonForRevision}</small>}
            </Link>
          ))}
        </div>
      </section>
      <SupplierQuoteWorkspace
        canManage={canManageRfqs}
        canViewInbox={canViewInbox}
        incoming={incoming}
        rfq={rfq}
      />
      <div className="tab-list" role="tablist">
        {[
          ['preview', 'Preview'],
          ...(canManageRfqs ? [['composer', 'Draft composer']] : []),
          ['messages', `Messages (${outgoing.length + incoming.length})`],
        ].map(([value, label]) => (
          <button
            aria-selected={tab === value}
            className={tab === value ? 'tab-list__button tab-list__button--active' : 'tab-list__button'}
            key={value}
            onClick={() => { if (value === 'composer') syncDraft(); setTab(value); }}
            role="tab"
            type="button"
          >{label}</button>
        ))}
      </div>
      {tab === 'preview' && (
        <div className="rfq-preview-grid">
          <section className="panel rfq-preview">
            <div className="panel__header"><div><h2>HTML preview</h2><p>{preview?.subject || rfq.emailSubject}</p></div></div>
            {preview?.html ? (
              <iframe className="email-html-preview" sandbox="" srcDoc={preview.html} title="RFQ HTML email preview" />
            ) : <EmptyState title="No HTML draft" description="Generate or save an RFQ email draft first." />}
          </section>
          <section className="panel rfq-text-preview">
            <div className="panel__header"><div><h2>Plain text</h2><p>Plain-text email body</p></div></div>
            <pre>{preview?.text || rfq.emailText || 'No plain-text draft.'}</pre>
            {rfq.pdfAttachment && (
              <div className="form-actions"><Button size="small" onClick={downloadPdf} variant="secondary"><Download size={15} /> Download PDF</Button></div>
            )}
          </section>
        </div>
      )}
      {tab === 'composer' && editable && (
        <form className="panel form-stack rfq-composer" onSubmit={saveDraft}>
          <label className="field"><span>Subject <i>*</i></span>
            <input required value={subject} onChange={(event) => setSubject(event.target.value)} />
          </label>
          <label className="field"><span>HTML body <i>*</i></span>
            <textarea className="code-input" required rows="12" value={html} onChange={(event) => setHtml(event.target.value)} />
          </label>
          <label className="field"><span>Plain-text body <i>*</i></span>
            <textarea required rows="8" value={text} onChange={(event) => setText(event.target.value)} />
          </label>
          <label className="field"><span>Response deadline</span>
            <input type="datetime-local" value={deadline} onChange={(event) => setDeadline(event.target.value)} />
          </label>
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setTab('preview')}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save draft'}</Button>
          </div>
        </form>
      )}
      {tab === 'messages' && (
        <div className="rfq-preview-grid">
          <section className="panel">
            <div className="panel__header"><div><h2>Outgoing history</h2><p>Delivery provider records</p></div></div>
            {outgoing.length ? outgoing.map((message) => (
              <article className="email-record" key={getId(message)}>
                <strong>{message.subject}</strong>
                <span>{message.status} · {formatDate(message.sentAt || message.createdAt)}</span>
                <small>{(message.intendedTo || message.to || []).join(', ')}</small>
                {message.error && <p>{message.error}</p>}
              </article>
            )) : <EmptyState title="No outgoing messages" description="Sending an RFQ creates the delivery record." />}
          </section>
          <section className="panel">
            <div className="panel__header"><div><h2>Supplier responses</h2><p>Inbound emails linked to this RFQ</p></div></div>
            {incoming.length ? incoming.map((email) => (
              canViewInbox ? (
                <Link className="email-record email-record--link" key={getId(email)} to={`/emails/inbox/${getId(email)}`}>
                  <strong>{email.subject || '(No subject)'}</strong>
                  <span>{email.responseType?.replaceAll('_', ' ')} · {email.processingStatus?.replaceAll('_', ' ')}</span>
                  <small>{email.from}</small>
                </Link>
              ) : (
                <article className="email-record" key={getId(email)}>
                  <strong>{email.subject || '(No subject)'}</strong>
                  <span>{email.responseType?.replaceAll('_', ' ')} · {email.processingStatus?.replaceAll('_', ' ')}</span>
                </article>
              )
            )) : <EmptyState title="No supplier responses" description="Inbound responses appear after mailbox synchronisation." />}
          </section>
        </div>
      )}
      {sendConfirm && (
        <Modal onClose={() => setSendConfirm(false)} title="Confirm RFQ send">
          <p>Send <strong>{rfq.rfqNumber}</strong> to the supplier using the backend provider configuration?</p>
          <p className="field-hint">Test mode may route the actual recipient to the configured test address. No real supplier email should be used during development.</p>
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setSendConfirm(false)}>Cancel</Button>
            <Button disabled={submitting} onClick={confirmSend}>{submitting ? 'Sending…' : 'Confirm send'}</Button>
          </div>
        </Modal>
      )}
      {canManageRfqs && rfq.status === 'action_required' && (
        <div className="form-actions">
          {isCurrentRevision && <Button variant="secondary" disabled={submitting} onClick={() => changeStatus('ready')}>Approve retry</Button>}
          {isCurrentRevision && <Button variant="danger" disabled={submitting} onClick={() => changeStatus('cancelled')}>Cancel RFQ</Button>}
        </div>
      )}
      {canManageRfqs && isCurrentRevision && ['draft', 'ready', 'sent', 'partially_responded', 'responded', 'action_required'].includes(rfq.status) && (
        <div className="form-actions"><Button variant="secondary" disabled={submitting} onClick={() => changeStatus('closed')}>Close RFQ</Button></div>
      )}
      {revisionModal && (
        <Modal onClose={() => setRevisionModal(false)} title="Reconcile RFQ revision">
          <form className="form-stack" onSubmit={createRevision}>
            <p>Reconcile this supplier’s RFQ against the latest Procurement Request. A changed snapshot will create a new draft; it will not be sent.</p>
            <label className="field"><span>Reason for revision <i>*</i></span>
              <textarea required minLength="3" maxLength="500" rows="3" value={revisionReason} onChange={(event) => setRevisionReason(event.target.value)} />
            </label>
            <div className="form-actions">
              <Button variant="secondary" onClick={() => setRevisionModal(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting || revisionReason.trim().length < 3}>{submitting ? 'Reconciling…' : 'Reconcile'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
