import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Button from '../ui/Button.jsx';
import FormSection from '../ui/FormSection.jsx';
import SupplierCategoryCoverageSelector from './SupplierCategoryCoverageSelector.jsx';
import { compactObject } from '../../utils/entities.js';
import { normalizeCoverageIds } from '../../utils/categories.js';

const emptyContact = () => ({ name: '', position: '', email: '', phone: '' });
const addressFields = [
  ['street', 'Street'],
  ['suburb', 'Suburb'],
  ['city', 'City'],
  ['province', 'Province'],
  ['postalCode', 'Postal code'],
  ['country', 'Country'],
];

export default function SupplierForm({
  supplier,
  categories,
  onSubmit,
  onCancel,
  submitting = false,
}) {
  const [form, setForm] = useState(() => ({
    companyName: supplier?.companyName || '',
    tradingName: supplier?.tradingName || '',
    registrationNumber: supplier?.registrationNumber || '',
    vatNumber: supplier?.vatNumber || '',
    email: supplier?.email || '',
    phone: supplier?.phone || '',
    website: supplier?.website || '',
    notes: supplier?.notes || '',
    contacts: (supplier?.contacts || []).map((contact) => ({
      name: contact.name || '',
      position: contact.position || '',
      email: contact.email || '',
      phone: contact.phone || '',
    })),
    address: Object.fromEntries(
      addressFields.map(([key]) => [key, supplier?.address?.[key] || '']),
    ),
    categories: normalizeCoverageIds(supplier?.categories || [], categories),
  }));
  const [error, setError] = useState('');
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  function submit(event) {
    event.preventDefault();
    const contacts = form.contacts
      .map((contact) => compactObject(Object.fromEntries(
        Object.entries(contact).map(([key, value]) => [key, value.trim()]),
      )))
      .filter((contact) => Object.keys(contact).length > 0);
    if (contacts.some((contact) => !contact.name)) {
      setError('Every contact entry needs a name, or remove the empty entry.');
      return;
    }

    setError('');
    onSubmit({
      companyName: form.companyName.trim(),
      tradingName: form.tradingName.trim(),
      registrationNumber: form.registrationNumber.trim(),
      vatNumber: form.vatNumber.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      website: form.website.trim(),
      notes: form.notes.trim(),
      contacts,
      address: compactObject(form.address),
      categories: [...new Set(form.categories)],
    });
  }

  return (
    <form className="form-stack entity-form" onSubmit={submit}>
      {error && <div className="form-error" role="alert">{error}</div>}
      <FormSection description="Company identity and primary contact details." title="Company details">
        <div className="form-grid form-grid--two">
          <label className="field"><span>Company name <i>*</i></span>
            <input autoFocus maxLength="160" onChange={(event) => update('companyName', event.target.value)} required value={form.companyName} />
          </label>
          <label className="field"><span>Trading name</span>
            <input onChange={(event) => update('tradingName', event.target.value)} value={form.tradingName} />
          </label>
          <label className="field"><span>Registration number</span>
            <input onChange={(event) => update('registrationNumber', event.target.value)} value={form.registrationNumber} />
          </label>
          <label className="field"><span>VAT number</span>
            <input onChange={(event) => update('vatNumber', event.target.value)} value={form.vatNumber} />
          </label>
          <label className="field"><span>Email</span>
            <input autoComplete="email" onChange={(event) => update('email', event.target.value)} type="email" value={form.email} />
          </label>
          <label className="field"><span>Phone</span>
            <input autoComplete="tel" onChange={(event) => update('phone', event.target.value)} type="tel" value={form.phone} />
          </label>
          <label className="field field--full"><span>Website</span>
            <input onChange={(event) => update('website', event.target.value)} placeholder="https://example.com" type="url" value={form.website} />
          </label>
        </div>
      </FormSection>

      <FormSection description="Add one or more supplier contacts." title="Contact persons">
        <div className="form-stack form-stack--compact">
          {form.contacts.map((contact, index) => (
            <div className="repeat-card" key={`contact-${index}`}>
              <div className="repeat-card__heading">
                <strong>Contact {index + 1}</strong>
                <button aria-label={`Remove contact ${index + 1}`} className="subtle-link subtle-link--danger" onClick={() => update('contacts', form.contacts.filter((_, position) => position !== index))} type="button"><Trash2 size={14} /> Remove</button>
              </div>
              <div className="form-grid form-grid--two">
                {[
                  ['name', 'Name'],
                  ['position', 'Position'],
                  ['email', 'Email'],
                  ['phone', 'Phone'],
                ].map(([key, label]) => (
                  <label className="field" key={key}><span>{label}{key === 'name' && <i> *</i>}</span>
                    <input
                      onChange={(event) => update('contacts', form.contacts.map((entry, position) => position === index ? { ...entry, [key]: event.target.value } : entry))}
                      type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'}
                      value={contact[key]}
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
          <Button className="button--align-start" onClick={() => update('contacts', [...form.contacts, emptyContact()])} size="small" variant="secondary"><Plus size={14} /> Add contact</Button>
        </div>
      </FormSection>

      <FormSection title="Address">
        <div className="form-grid form-grid--two">
          {addressFields.map(([key, label]) => (
            <label className="field" key={key}><span>{label}</span>
              <input onChange={(event) => update('address', { ...form.address, [key]: event.target.value })} value={form.address[key]} />
            </label>
          ))}
        </div>
      </FormSection>

      <FormSection description="Choose a whole main category or specific subcategories. All selections reference existing categories." title="Category coverage">
        <SupplierCategoryCoverageSelector
          categories={categories}
          onChange={(value) => update('categories', value)}
          value={form.categories}
        />
      </FormSection>

      <FormSection title="Notes">
        <label className="field"><span>Internal notes</span>
          <textarea maxLength="2000" onChange={(event) => update('notes', event.target.value)} rows="3" value={form.notes} />
        </label>
      </FormSection>
      <div className="form-actions">
        <Button onClick={onCancel} variant="secondary">Cancel</Button>
        <Button disabled={submitting} type="submit">{submitting ? 'Saving…' : supplier ? 'Save changes' : 'Register supplier'}</Button>
      </div>
    </form>
  );
}
