import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  getBootstrapStatus,
  registerBootstrapAdmin,
  registerStaff,
} from '../services/authService.js';

export default function RegisterStaff({ bootstrap = false }) {
  const { loading: sessionLoading } = useAuth();
  const navigate = useNavigate();
  const notify = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [registrationKey, setRegistrationKey] = useState('');
  const [bootstrapStatus, setBootstrapStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(bootstrap);
  const [statusError, setStatusError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!bootstrap) return undefined;

    let active = true;
    getBootstrapStatus()
      .then((status) => {
        if (active) setBootstrapStatus(status);
      })
      .catch((requestError) => {
        if (active) setStatusError(requestError.message);
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bootstrap]);

  async function submit(event) {
    event.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const details = { name, email, password };
      if (bootstrap) {
        await registerBootstrapAdmin({ ...details, registrationKey });
        navigate('/login', {
          replace: true,
          state: { registrationComplete: true },
        });
        return;
      }

      await registerStaff(details);
      setName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      notify('Administrator account created.');
    } catch (requestError) {
      setError(requestError.message);
      if (bootstrap && requestError.status === 409) {
        setBootstrapStatus({ available: false, reason: 'completed' });
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (bootstrap) {
    if (sessionLoading || statusLoading) {
      return <main className="auth-page"><p>Checking administrator setup…</p></main>;
    }

    if (statusError) {
      return (
        <main className="auth-page">
          <section className="auth-card">
            <h1>Administrator setup unavailable</h1>
            <p className="auth-error" role="alert">{statusError}</p>
            <Link className="auth-card__setup-link" to="/login">Return to sign in</Link>
          </section>
        </main>
      );
    }

    if (!bootstrapStatus?.available) {
      const message = bootstrapStatus?.reason === 'completed'
        ? 'Initial administrator setup has already been completed. Ask an administrator to create your account.'
        : 'Initial administrator setup has not been enabled. Contact the system administrator.';

      return (
        <main className="auth-page">
          <section className="auth-card">
            <div className="auth-card__brand"><span className="brand-mark">L</span><strong>lwendo<span>OS</span></strong></div>
            <h1>Setup unavailable</h1>
            <p>{message}</p>
            <Link className="auth-card__setup-link" to="/login">Return to sign in</Link>
          </section>
        </main>
      );
    }

    return (
      <main className="auth-page">
        <form className="auth-card" onSubmit={submit}>
          <div className="auth-card__brand"><span className="brand-mark">L</span><strong>lwendo<span>OS</span></strong></div>
          <div>
            <p className="eyebrow">ONE-TIME SETUP</p>
            <h1>Register the first administrator</h1>
            <p>This setup is available only until the first staff account is created.</p>
          </div>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <RegistrationFields
            confirmPassword={confirmPassword}
            email={email}
            name={name}
            onConfirmPasswordChange={setConfirmPassword}
            onEmailChange={setEmail}
            onNameChange={setName}
            onPasswordChange={setPassword}
            onRegistrationKeyChange={setRegistrationKey}
            password={password}
            registrationKey={registrationKey}
            showRegistrationKey
          />
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Creating administrator…' : 'Create first administrator'}
          </Button>
          <Link className="auth-card__setup-link" to="/login">Return to sign in</Link>
        </form>
      </main>
    );
  }

  return (
    <>
      <PageHeader
        description="New staff accounts receive the administrator permission set."
        title="Register administrator"
      />
      <form className="panel form-stack auth-register" onSubmit={submit}>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <RegistrationFields
          confirmPassword={confirmPassword}
          email={email}
          name={name}
          onConfirmPasswordChange={setConfirmPassword}
          onEmailChange={setEmail}
          onNameChange={setName}
          onPasswordChange={setPassword}
          password={password}
        />
        <div className="form-actions">
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create administrator account'}
          </Button>
        </div>
      </form>
    </>
  );
}

function RegistrationFields({
  confirmPassword,
  email,
  name,
  onConfirmPasswordChange,
  onEmailChange,
  onNameChange,
  onPasswordChange,
  onRegistrationKeyChange,
  password,
  registrationKey,
  showRegistrationKey = false,
}) {
  return (
    <>
      <label className="field"><span>Full name <i>*</i></span>
        <input autoComplete="name" required value={name} onChange={(event) => onNameChange(event.target.value)} />
      </label>
      <label className="field"><span>Email address <i>*</i></span>
        <input autoComplete="email" required type="email" value={email} onChange={(event) => onEmailChange(event.target.value)} />
      </label>
      <label className="field"><span>Password <i>*</i></span>
        <input autoComplete="new-password" minLength={12} required type="password" value={password} onChange={(event) => onPasswordChange(event.target.value)} />
        <small className="field-hint">Use at least 12 characters.</small>
      </label>
      <label className="field"><span>Confirm password <i>*</i></span>
        <input autoComplete="new-password" minLength={12} required type="password" value={confirmPassword} onChange={(event) => onConfirmPasswordChange(event.target.value)} />
      </label>
      {showRegistrationKey && (
        <label className="field"><span>Administrator registration key <i>*</i></span>
          <input
            autoComplete="off"
            required
            type="password"
            value={registrationKey}
            onChange={(event) => onRegistrationKeyChange(event.target.value)}
          />
          <small className="field-hint">This key is validated by the backend and is never saved to this application.</small>
        </label>
      )}
    </>
  );
}
