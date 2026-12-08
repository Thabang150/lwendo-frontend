import { useCallback, useEffect, useMemo, useState } from 'react';
import { FilePlus2, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from './ui/Button.jsx';
import { EmptyState, ErrorState, LoadingState } from './ui/States.jsx';
import { useToast } from './ui/Toast.jsx';
import {
  amendSupplierQuote,
  changeSupplierQuoteStatus,
  createSupplierQuote,
  getSupplierQuoteComparison,
  getSupplierQuotes,
  updateSupplierQuote,
} from '../services/rfqService.js';
import { formatDate } from '../utils/formatters.js';
import { getId } from '../utils/entities.js';
import { privilegedEmailMessage } from '../utils/privilegedEmail.js';

const numericFields = [
  ['subtotal', 'Subtotal'],
  ['discountAmount', 'Discount'],
  ['discountRate', 'Discount rate (%)'],
  ['taxAmount', 'Tax'],
  ['taxRate', 'Tax rate (%)'],
  ['deliveryCost', 'Delivery cost'],
  ['otherCharges', 'Other charges'],
  ['grandTotal', 'Grand total'],
];

function createCaptureKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (globalThis.crypto?.getRandomValues) {
    return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)))
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function requestLines(rfq) {
  return (rfq.items || []).map((item) => ({
    rfqItemRequestItem: getId(item.requestItem) || '',
    procurementRequestItem: getId(item.requestItem) || '',
    description: item.productName || '',
    quotedQuantity: item.quantity === undefined ? '' : String(item.quantity),
    unit: item.unit || '',
    unitPrice: '',
    lineTotal: '',
    availability: 'unknown',
    deliveryEstimate: '',
    specificationAssessment: 'not_assessed',
    isAlternative: false,
    notes: '',
  }));
}

function quoteToForm(quote, rfq) {
  const lines = quote?.lines?.length
    ? quote.lines.map((line) => ({
      ...line,
      rfqItemRequestItem: getId(line.rfqItemRequestItem) || '',
      procurementRequestItem: getId(line.procurementRequestItem) || '',
      product: getId(line.product) || '',
      quotedQuantity: line.quotedQuantity === undefined ? '' : String(line.quotedQuantity),
      unitPrice: line.unitPrice === undefined ? '' : String(line.unitPrice),
      discountAmount: line.discountAmount === undefined ? '' : String(line.discountAmount),
      discountRate: line.discountRate === undefined ? '' : String(line.discountRate),
      taxAmount: line.taxAmount === undefined ? '' : String(line.taxAmount),
      taxRate: line.taxRate === undefined ? '' : String(line.taxRate),
      lineTotal: line.lineTotal === undefined ? '' : String(line.lineTotal),
    }))
    : requestLines(rfq);
  return {
    supplierReference: quote?.supplierReference || '',
    quoteDate: quote?.quoteDate ? new Date(quote.quoteDate).toISOString().slice(0, 10) : '',
    validUntil: quote?.validUntil ? new Date(quote.validUntil).toISOString().slice(0, 10) : '',
    currency: quote?.currency || '',
    lines,
    ...Object.fromEntries(numericFields.map(([field]) => [
      field,
      quote?.[field] === undefined || quote?.[field] === null ? '' : String(quote[field]),
    ])),
    paymentTerms: quote?.paymentTerms || '',
    deliveryTerms: quote?.deliveryTerms || '',
    leadTime: quote?.leadTime || '',
    supplierNotes: quote?.supplierNotes || '',
    pricesIncludeTax: quote?.pricesIncludeTax === true
      ? 'yes'
      : quote?.pricesIncludeTax === false
        ? 'no'
        : '',
    inboundEmail: getId(quote?.inboundEmail) || '',
    evidenceAttachments: (quote?.evidenceAttachments || []).map(getId),
    amendmentReason: '',
  };
}

function numberValue(value) {
  if (value === '' || value === null || value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toPayload(form) {
  return {
    supplierReference: form.supplierReference.trim(),
    ...(form.quoteDate ? { quoteDate: new Date(`${form.quoteDate}T00:00:00.000Z`).toISOString() } : {}),
    ...(form.validUntil ? { validUntil: new Date(`${form.validUntil}T00:00:00.000Z`).toISOString() } : {}),
    currency: form.currency.trim().toUpperCase(),
    lines: form.lines.map((line) => ({
      ...(line.rfqItemRequestItem ? { rfqItemRequestItem: line.rfqItemRequestItem } : {}),
      ...(line.procurementRequestItem ? { procurementRequestItem: line.procurementRequestItem } : {}),
      ...(line.product ? { product: line.product } : {}),
      description: line.description.trim(),
      productCode: line.productCode?.trim() || '',
      manufacturer: line.manufacturer?.trim() || '',
      ...(numberValue(line.quotedQuantity) !== undefined ? { quotedQuantity: numberValue(line.quotedQuantity) } : {}),
      unit: line.unit?.trim() || '',
      ...(numberValue(line.unitPrice) !== undefined ? { unitPrice: numberValue(line.unitPrice) } : {}),
      ...(numberValue(line.discountAmount) !== undefined ? { discountAmount: numberValue(line.discountAmount) } : {}),
      ...(numberValue(line.discountRate) !== undefined ? { discountRate: numberValue(line.discountRate) } : {}),
      ...(numberValue(line.taxAmount) !== undefined ? { taxAmount: numberValue(line.taxAmount) } : {}),
      ...(numberValue(line.taxRate) !== undefined ? { taxRate: numberValue(line.taxRate) } : {}),
      ...(numberValue(line.lineTotal) !== undefined ? { lineTotal: numberValue(line.lineTotal) } : {}),
      availability: line.availability || 'unknown',
      deliveryEstimate: line.deliveryEstimate?.trim() || '',
      specificationAssessment: line.specificationAssessment || 'not_assessed',
      isAlternative: Boolean(line.isAlternative),
      notes: line.notes?.trim() || '',
    })),
    ...Object.fromEntries(numericFields
      .map(([field]) => [field, numberValue(form[field])])
      .filter(([, value]) => value !== undefined)),
    ...(form.pricesIncludeTax
      ? { pricesIncludeTax: form.pricesIncludeTax === 'yes' }
      : {}),
    paymentTerms: form.paymentTerms.trim(),
    deliveryTerms: form.deliveryTerms.trim(),
    leadTime: form.leadTime.trim(),
    supplierNotes: form.supplierNotes.trim(),
    inboundEmail: form.inboundEmail || null,
    evidenceAttachments: form.evidenceAttachments,
  };
}

function formatAmount(value, currency) {
  if (value === null || value === undefined) return 'Not supplied';
  return `${currency || ''} ${Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`.trim();
}

function availableTransitions(status) {
  if (status === 'draft') return [['received', 'Mark received'], ['withdrawn', 'Withdraw']];
  if (status === 'received') return [['under_review', 'Review'], ['rejected', 'Reject'], ['withdrawn', 'Withdraw']];
  if (status === 'under_review') return [['accepted', 'Accept'], ['rejected', 'Reject'], ['withdrawn', 'Withdraw']];
  return [];
}

export default function SupplierQuoteWorkspace({
  rfq,
  incoming = [],
  canManage,
  canViewInbox,
}) {
  const notify = useToast();
  const rfqId = getId(rfq);
  const groupId = getId(rfq.rfqGroup);
  const [quotes, setQuotes] = useState([]);
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshError, setRefreshError] = useState('');
  const [formMode, setFormMode] = useState('');
  const [editingQuote, setEditingQuote] = useState(null);
  const [captureKey, setCaptureKey] = useState('');
  const [form, setForm] = useState(() => quoteToForm(null, rfq));
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshError('');
    try {
      const [quoteRows, comparisonResult] = await Promise.all([
        getSupplierQuotes({ rfqId, limit: 100 }),
        groupId ? getSupplierQuoteComparison(groupId) : Promise.resolve(null),
      ]);
      setQuotes(Array.isArray(quoteRows) ? quoteRows : []);
      setComparison(comparisonResult);
    } catch (error) {
      setRefreshError(error.message || 'Unable to load supplier quotes.');
    } finally {
      setLoading(false);
    }
  }, [groupId, rfqId]);

  useEffect(() => {
    setLoading(true);
    refresh();
  }, [refresh]);

  const latestQuote = useMemo(
    () => quotes.find((quote) => quote.isLatest),
    [quotes],
  );
  const currentComparison = comparison?.revisions?.find(
    (revision) => Number(revision.sourceRevision) === Number(rfq.sourceRevision || 0),
  );
  const selectedInboundEmail = incoming.find(
    (email) => getId(email) === form.inboundEmail,
  );
  const originalEmailAttachmentId = getId(selectedInboundEmail?.originalEmail);

  function openForm(mode, quote = null) {
    setFormMode(mode);
    setEditingQuote(quote);
    setCaptureKey(mode === 'create' || mode === 'amend' ? createCaptureKey() : '');
    setForm(quoteToForm(quote, rfq));
  }

  function closeForm() {
    if (saving) return;
    setFormMode('');
    setEditingQuote(null);
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateLine(index, field, value) {
    setForm((current) => ({
      ...current,
      lines: current.lines.map((line, lineIndex) =>
        lineIndex === index ? { ...line, [field]: value } : line,
      ),
    }));
  }

  function selectInboundEmail(emailId) {
    const email = incoming.find((entry) => getId(entry) === emailId);
    const attachments = email
      ? [...(email.attachments || []).map(getId), ...(email.originalEmail ? [getId(email.originalEmail)] : [])]
        .filter(Boolean)
      : [];
    setForm((current) => ({
      ...current,
      inboundEmail: emailId,
      evidenceAttachments: attachments,
    }));
  }

  async function saveQuote(event) {
    event.preventDefault();
    if (formMode === 'amend' && form.amendmentReason.trim().length < 3) {
      notify('Provide a reason for the amendment.', 'error');
      return;
    }
    setSaving(true);
    const payload = toPayload(form);
    if (!canViewInbox) {
      delete payload.inboundEmail;
      delete payload.evidenceAttachments;
    }
    try {
      if (formMode === 'create') {
        await createSupplierQuote({
          rfqId,
          captureKey,
          ...payload,
        });
        notify('Quote draft captured.');
      } else if (formMode === 'edit') {
        await updateSupplierQuote(getId(editingQuote), {
          expectedUpdatedAt: editingQuote.updatedAt,
          ...payload,
        });
        notify('Quote draft updated.');
      } else if (formMode === 'amend') {
        await amendSupplierQuote(getId(editingQuote), {
          captureKey,
          expectedUpdatedAt: editingQuote.updatedAt,
          reason: form.amendmentReason.trim(),
          ...payload,
        });
        notify('Quote amendment recorded as a new version.');
      }
      setFormMode('');
      setEditingQuote(null);
      await refresh();
    } catch (error) {
      notify(privilegedEmailMessage(error, 'Saving the supplier quote'), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function transition(quote, status) {
    setSaving(true);
    try {
      await changeSupplierQuoteStatus(getId(quote), {
        status,
        expectedUpdatedAt: quote.updatedAt,
      });
      notify(`Quote marked ${status.replaceAll('_', ' ')}.`);
      await refresh();
    } catch (error) {
      notify(privilegedEmailMessage(error, 'Updating the quote status'), 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState label="Loading supplier quotes…" />;
  if (refreshError) return <ErrorState message={refreshError} onRetry={refresh} />;
  if (!groupId) {
    return (
      <section className="panel">
        <div className="panel__header"><div><h2>Supplier quotes</h2></div></div>
        <p className="field-hint">This RFQ is not linked to an RFQ Group, so quote capture and comparison are unavailable.</p>
      </section>
    );
  }

  return (
    <section className="panel supplier-quotes">
      <div className="panel__header">
        <div>
          <h2>Supplier quotes</h2>
          <p>Manually recorded against RFQ revision {rfq.revisionNumber || 1}. Email contents are not extracted automatically.</p>
        </div>
        {canManage && !latestQuote && (
          <Button onClick={() => openForm('create')}><FilePlus2 size={16} /> Capture quote</Button>
        )}
        {canManage && latestQuote && latestQuote.status !== 'superseded' && (
          <Button onClick={() => openForm('amend', latestQuote)} variant="secondary">
            <RefreshCw size={16} /> Record amendment
          </Button>
        )}
      </div>

      {formMode && (
        <form className="form-stack supplier-quote-form" onSubmit={saveQuote}>
          <h3>{formMode === 'create' ? 'Capture supplier quote' : formMode === 'edit' ? 'Edit quote draft' : 'Record quote amendment'}</h3>
          {formMode === 'amend' && (
            <label className="field"><span>Reason for amendment <i>*</i></span>
              <textarea required minLength="3" maxLength="500" rows="2" value={form.amendmentReason} onChange={(event) => updateField('amendmentReason', event.target.value)} />
            </label>
          )}
          <div className="form-grid">
            <label className="field"><span>Supplier quote reference</span>
              <input maxLength="120" value={form.supplierReference} onChange={(event) => updateField('supplierReference', event.target.value)} />
            </label>
            <label className="field"><span>Currency (ISO code) <i>*</i></span>
              <input required maxLength="3" pattern="[A-Za-z]{3}" placeholder="e.g. ZAR" value={form.currency} onChange={(event) => updateField('currency', event.target.value)} />
            </label>
            <label className="field"><span>Quote date</span>
              <input type="date" value={form.quoteDate} onChange={(event) => updateField('quoteDate', event.target.value)} />
            </label>
            <label className="field"><span>Valid until</span>
              <input type="date" value={form.validUntil} onChange={(event) => updateField('validUntil', event.target.value)} />
            </label>
          </div>

          <div className="panel__header"><div><h3>Quoted items</h3><p>Unmatched and alternative lines can be recorded without forcing a match.</p></div>
            <Button size="small" variant="secondary" onClick={() => setForm((current) => ({
              ...current,
              lines: [...current.lines, {
                rfqItemRequestItem: '',
                procurementRequestItem: '',
                description: '',
                quotedQuantity: '',
                unit: '',
                unitPrice: '',
                lineTotal: '',
                availability: 'unknown',
                deliveryEstimate: '',
                specificationAssessment: 'not_assessed',
                isAlternative: false,
                notes: '',
              }],
            }))}>Add unmatched line</Button>
          </div>
          {form.lines.map((line, index) => (
            <fieldset className="supplier-quote-line" key={`${line.rfqItemRequestItem || 'extra'}-${index}`}>
              <legend className="supplier-quote-line__legend">
                {line.rfqItemRequestItem ? `Requested item ${index + 1}` : `Quote line ${index + 1}`}
                <Button
                  aria-label={`Remove quote line ${index + 1}`}
                  size="small"
                  variant="danger"
                  onClick={() => setForm((current) => ({
                    ...current,
                    lines: current.lines.filter((_, lineIndex) => lineIndex !== index),
                  }))}
                ><Trash2 size={13} /></Button>
              </legend>
              <div className="form-grid">
                <label className="field"><span>Request item match</span>
                  <select
                    value={line.rfqItemRequestItem || ''}
                    onChange={(event) => {
                      const itemId = event.target.value;
                      setForm((current) => ({
                        ...current,
                        lines: current.lines.map((currentLine, lineIndex) =>
                          lineIndex === index
                            ? {
                              ...currentLine,
                              rfqItemRequestItem: itemId,
                              procurementRequestItem: itemId,
                            }
                            : currentLine,
                        ),
                      }));
                    }}
                  >
                    <option value="">Unmatched</option>
                    {(rfq.items || []).map((item) => (
                      <option key={getId(item.requestItem)} value={getId(item.requestItem)}>
                        {item.productName} · {item.quantity} {item.unit}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field"><span>Description <i>*</i></span>
                  <input required maxLength="500" value={line.description} onChange={(event) => updateLine(index, 'description', event.target.value)} />
                </label>
                <label className="field"><span>Product code</span>
                  <input maxLength="120" value={line.productCode || ''} onChange={(event) => updateLine(index, 'productCode', event.target.value)} />
                </label>
                <label className="field"><span>Manufacturer / brand</span>
                  <input maxLength="200" value={line.manufacturer || ''} onChange={(event) => updateLine(index, 'manufacturer', event.target.value)} />
                </label>
                <label className="field"><span>Quoted quantity</span>
                  <input min="0.000001" step="any" type="number" value={line.quotedQuantity} onChange={(event) => updateLine(index, 'quotedQuantity', event.target.value)} />
                </label>
                <label className="field"><span>Unit</span>
                  <input maxLength="80" value={line.unit} onChange={(event) => updateLine(index, 'unit', event.target.value)} />
                </label>
                <label className="field"><span>Unit price</span>
                  <input min="0" step="any" type="number" value={line.unitPrice} onChange={(event) => updateLine(index, 'unitPrice', event.target.value)} />
                </label>
                <label className="field"><span>Discount</span>
                  <input min="0" step="any" type="number" value={line.discountAmount || ''} onChange={(event) => updateLine(index, 'discountAmount', event.target.value)} />
                </label>
                <label className="field"><span>Discount rate (%)</span>
                  <input min="0" step="any" type="number" value={line.discountRate || ''} onChange={(event) => updateLine(index, 'discountRate', event.target.value)} />
                </label>
                <label className="field"><span>Tax</span>
                  <input min="0" step="any" type="number" value={line.taxAmount || ''} onChange={(event) => updateLine(index, 'taxAmount', event.target.value)} />
                </label>
                <label className="field"><span>Tax rate (%)</span>
                  <input min="0" step="any" type="number" value={line.taxRate || ''} onChange={(event) => updateLine(index, 'taxRate', event.target.value)} />
                </label>
                <label className="field"><span>Line total</span>
                  <input min="0" step="any" type="number" value={line.lineTotal} onChange={(event) => updateLine(index, 'lineTotal', event.target.value)} />
                </label>
                <label className="field"><span>Availability</span>
                  <select value={line.availability || 'unknown'} onChange={(event) => updateLine(index, 'availability', event.target.value)}>
                    {['unknown', 'available', 'partial', 'unavailable', 'backorder'].map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
                  </select>
                </label>
                <label className="field"><span>Specification assessment</span>
                  <select value={line.specificationAssessment || 'not_assessed'} onChange={(event) => updateLine(index, 'specificationAssessment', event.target.value)}>
                    <option value="not_assessed">Not assessed</option>
                    <option value="matches">Matches request</option>
                    <option value="differs">Differs</option>
                  </select>
                </label>
                <label className="field"><span>Delivery estimate</span>
                  <input maxLength="240" value={line.deliveryEstimate || ''} onChange={(event) => updateLine(index, 'deliveryEstimate', event.target.value)} />
                </label>
              </div>
              <label className="checkbox-field">
                <input checked={Boolean(line.isAlternative)} onChange={(event) => updateLine(index, 'isAlternative', event.target.checked)} type="checkbox" />
                <span>Alternative product or specification</span>
              </label>
              <label className="field"><span>Line notes</span>
                <textarea maxLength="2000" rows="2" value={line.notes || ''} onChange={(event) => updateLine(index, 'notes', event.target.value)} />
              </label>
            </fieldset>
          ))}

          <div className="form-grid">
            {numericFields.map(([field, label]) => (
              <label className="field" key={field}><span>{label}</span>
                <input min="0" step="any" type="number" value={form[field]} onChange={(event) => updateField(field, event.target.value)} />
              </label>
            ))}
            <label className="field"><span>Lead time</span>
              <input maxLength="240" value={form.leadTime} onChange={(event) => updateField('leadTime', event.target.value)} />
            </label>
            <label className="field"><span>Prices include tax?</span>
              <select value={form.pricesIncludeTax} onChange={(event) => updateField('pricesIncludeTax', event.target.value)}>
                <option value="">Not stated</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </label>
          </div>
          <label className="field"><span>Payment terms</span>
            <textarea maxLength="2000" rows="2" value={form.paymentTerms} onChange={(event) => updateField('paymentTerms', event.target.value)} />
          </label>
          <label className="field"><span>Delivery terms</span>
            <textarea maxLength="2000" rows="2" value={form.deliveryTerms} onChange={(event) => updateField('deliveryTerms', event.target.value)} />
          </label>
          <label className="field"><span>Supplier notes</span>
            <textarea maxLength="4000" rows="3" value={form.supplierNotes} onChange={(event) => updateField('supplierNotes', event.target.value)} />
          </label>
          {canViewInbox && (
            <label className="field"><span>Matched inbound email (optional)</span>
              <select value={form.inboundEmail} onChange={(event) => selectInboundEmail(event.target.value)}>
                <option value="">No inbound email reference</option>
                {incoming.map((email) => (
                  <option key={getId(email)} value={getId(email)}>
                    {email.subject || '(No subject)'} · {formatDate(email.receivedAt)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {canViewInbox && form.inboundEmail && (
            <div className="field">
              <span>Preserved email evidence</span>
              {originalEmailAttachmentId && (
                  <label className="checkbox-field" key={originalEmailAttachmentId}>
                    <input
                      checked={form.evidenceAttachments.includes(originalEmailAttachmentId)}
                      onChange={(event) => updateField(
                        'evidenceAttachments',
                        event.target.checked
                          ? [...form.evidenceAttachments, originalEmailAttachmentId]
                          : form.evidenceAttachments.filter((value) => value !== originalEmailAttachmentId),
                      )}
                      type="checkbox"
                    />
                    <span>Original email file</span>
                  </label>
              )}
              {(selectedInboundEmail?.attachments || []).map((attachment) => {
                const attachmentId = getId(attachment);
                return (
                  <label className="checkbox-field" key={attachmentId}>
                    <input
                      checked={form.evidenceAttachments.includes(attachmentId)}
                      onChange={(event) => updateField(
                        'evidenceAttachments',
                        event.target.checked
                          ? [...form.evidenceAttachments, attachmentId]
                          : form.evidenceAttachments.filter((value) => value !== attachmentId),
                      )}
                      type="checkbox"
                    />
                    <span>{attachment.filename || 'Email attachment'} ({attachment.mimeType || 'file'})</span>
                  </label>
                );
              })}
              {canViewInbox && <p className="field-hint">The linked email and attachments are not copied or modified.</p>}
            </div>
          )}
          <div className="form-actions">
            <Button disabled={saving} onClick={closeForm} variant="secondary">Cancel</Button>
            <Button disabled={saving || !form.currency.trim()} type="submit">{saving ? 'Saving…' : 'Save quote draft'}</Button>
          </div>
        </form>
      )}

      <section className="supplier-quote-history">
        <h3>Exact RFQ revision history</h3>
        {quotes.length ? quotes.map((quote) => (
          <article className="email-record" key={getId(quote)}>
            <strong>{quote.quoteNumber} · Quote version {quote.quoteVersion}</strong>
            <span>{quote.status.replaceAll('_', ' ')}{quote.isLatest ? ' · Latest' : ' · Historical'} · {quote.currency} {quote.grandTotal ?? 'Total not supplied'}</span>
            <small>Updated {formatDate(quote.updatedAt)}{quote.supplierReference ? ` · Supplier ref: ${quote.supplierReference}` : ''}</small>
            {quote.inboundEmail && canViewInbox && (
              <Link className="text-link" to={`/emails/inbox/${getId(quote.inboundEmail)}`}>View preserved email evidence</Link>
            )}
            {canManage && quote.isLatest && ['draft', 'under_review'].includes(quote.status) && (
              <div className="form-actions">
                <Button size="small" onClick={() => openForm('edit', quote)} variant="secondary"><Pencil size={14} /> Edit quote</Button>
                {availableTransitions(quote.status).map(([status, label]) => (
                  <Button key={status} size="small" disabled={saving} onClick={() => transition(quote, status)} variant="secondary">{label}</Button>
                ))}
              </div>
            )}
            {canManage && quote.isLatest && quote.status === 'received' && (
              <div className="form-actions">
                {availableTransitions(quote.status).map(([status, label]) => (
                  <Button key={status} size="small" disabled={saving} onClick={() => transition(quote, status)} variant="secondary">{label}</Button>
                ))}
              </div>
            )}
          </article>
        )) : (
          <EmptyState title="No supplier quote recorded" description={canManage ? 'Capture values from the supplier response. No values are extracted automatically.' : 'No quote has been manually captured for this RFQ revision.'} />
        )}
      </section>

      <section className="supplier-quote-comparison">
        <div className="panel__header"><div><h3>Supplier comparison</h3><p>Only like-for-like lines and currencies are ranked. Different source revisions stay separate.</p></div></div>
        {currentComparison?.hasMultipleCurrencies && (
          <p className="field-hint">Quotes use different currencies ({currentComparison.currencies.join(', ')}); no currency conversion is applied.</p>
        )}
        {currentComparison?.lowestComparableGrandTotals?.length > 0 && (
          <p className="field-hint">
            Lowest complete comparable totals: {currentComparison.lowestComparableGrandTotals
              .map((total) => `${total.currency} ${total.lowestAmount.toLocaleString()} (${total.quotes.join(', ')})`)
              .join(' · ')}
          </p>
        )}
        {comparison?.referenceConflicts?.length > 0 && (
          <p className="field-hint">Some quote records have inconsistent RFQ references and were excluded. Ask an administrator to investigate.</p>
        )}
        {currentComparison?.quotes?.length ? currentComparison.quotes.map((entry) => (
          <article className="email-record" key={entry.rfqId}>
            <strong>{entry.supplierName || 'Supplier'} · {entry.rfqNumber}</strong>
            {entry.quote ? (
              <>
                <span>Quote {entry.quote.quoteNumber} · {entry.quote.status.replaceAll('_', ' ')} · {entry.quote.currency} {entry.quote.grandTotal ?? 'Total not supplied'}</span>
                <small>
                  Subtotal {formatAmount(entry.quote.subtotal, entry.quote.currency)} · Discount {formatAmount(entry.quote.discountAmount, entry.quote.currency)} {entry.quote.discountRate === null ? '' : `(${entry.quote.discountRate}%)`} · Tax {formatAmount(entry.quote.taxAmount, entry.quote.currency)} {entry.quote.taxRate === null ? '' : `(${entry.quote.taxRate}%)`} · Delivery {formatAmount(entry.quote.deliveryCost, entry.quote.currency)} · Other {formatAmount(entry.quote.otherCharges, entry.quote.currency)} · Tax included {entry.quote.pricesIncludeTax === null ? 'not stated' : entry.quote.pricesIncludeTax ? 'yes' : 'no'}
                </small>
                {entry.missingRequestedItems.length > 0 && (
                  <small>Missing requested items: {entry.missingRequestedItems.map((item) => item.description).join(', ')}</small>
                )}
                {entry.unmatchedLines.length > 0 && (
                  <small>Unmatched or alternative lines: {entry.unmatchedLines.map((line) => line.description).join(', ')}</small>
                )}
                {entry.lines.map((line) => (
                  <span className="supplier-quote-comparison__line" key={line.lineId || `${entry.rfqId}-${line.description}`}>
                    <small>
                      {line.description}: {line.unitPrice === null ? 'No unit price' : `${entry.quote.currency} ${line.unitPrice} / ${line.unit || 'unit not stated'}`}
                      {line.lowestComparablePrice ? ' · Lowest comparable unit price' : ''}
                      {line.specificationAssessment !== 'matches' ? ` · ${line.specificationAssessment.replaceAll('_', ' ')}` : ''}
                    </small>
                    <small>
                      Qty {line.quantity ?? 'not stated'} (requested {line.requestedQuantity ?? 'not stated'}) · Discount {formatAmount(line.discountAmount, entry.quote.currency)} {line.discountRate === null ? '' : `(${line.discountRate}%)`} · Tax {formatAmount(line.taxAmount, entry.quote.currency)} {line.taxRate === null ? '' : `(${line.taxRate}%)`}
                      {line.manufacturer ? ` · ${line.manufacturer}` : ''}
                      {line.productCode ? ` · ${line.productCode}` : ''}
                      {line.comparisonFlags.length > 0 ? ` · ${line.comparisonFlags.join(', ').replaceAll('_', ' ')}` : ''}
                      {line.unit && !line.unitMatchesRequest ? ' · Unit differs from request; not ranked' : ''}
                      {!line.comparable && line.specificationAssessment !== 'matches' ? ' · Not ranked until specifications are confirmed' : ''}
                      {line.comparable && !line.hasComparablePeers ? ' · No like-for-like supplier peer' : ''}
                    </small>
                  </span>
                ))}
                {entry.incompleteFields.length > 0 && <small>Incomplete: {entry.incompleteFields.join(', ')}</small>}
              </>
            ) : <span>No quote captured</span>}
          </article>
        )) : (
          <EmptyState title="No comparable quotes yet" description="Quotes are compared only within the same Procurement Request source revision." />
        )}
      </section>
    </section>
  );
}
