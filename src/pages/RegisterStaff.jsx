import { useState } from 'react';
import PageHeader from '../components/layout/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { registerStaff } from '../services/authService.js';

const permissions = [
  ['rfq:view', 'View RFQs'],
  ['rfq:manage', 'Create and manage RFQs'],
  ['email:send', 'Send RFQ emails'],
  ['inbox:view', 'View email inbox and history'],
  ['email:sync', 'Synchronize the email inbox'],
  ['staff:manage', 'Create staff accounts'],
];

export default function RegisterStaff() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState(['rfq:view']);
  const [submitting, setSubmitting] = useState(false);
  const notify = useToast();

  function togglePermission(permission) {
    setSelectedPermissions((current) => current.includes(permission)
      ? current.filter((value) => value !== permission)
      : [...current, permission]);
  }

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await registerStaff({ name, email, password, permissions: selectedPermissions });
      setName('');
      setEmail('');
      setPassword('');
      setSelectedPermissions(['rfq:view']);
      notify('Staff account created.');
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader description="Only staff with account-management permission can create accounts." title="Register staff" />
      <form className="panel form-stack auth-register" onSubmit={submit}>
        <label className="field"><span>Full name <i>*</i></span>
          <input autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="field"><span>Email address <i>*</i></span>
          <input autoComplete="email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="field"><span>Temporary password <i>*</i></span>
          <input autoComplete="new-password" minLength={12} required type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
          <small className="field-hint">Use at least 12 characters and share it through a secure channel.</small>
        </label>
        <fieldset className="permission-list">
          <legend>Permissions</legend>
          {permissions.map(([value, label]) => (
            <label key={value}>
              <input checked={selectedPermissions.includes(value)} onChange={() => togglePermission(value)} type="checkbox" />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <div className="form-actions"><Button type="submit" disabled={submitting}>{submitting ? 'Creating account…' : 'Create staff account'}</Button></div>
      </form>
    </>
  );
}
