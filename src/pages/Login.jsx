import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { staff, loading, error: sessionError, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <div className="auth-page"><p>Restoring staff session…</p></div>;
  if (staff) return <Navigate to={location.state?.from?.pathname || '/'} replace />;

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await login({ email, password });
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-card__brand"><span className="brand-mark">L</span><strong>lwendo<span>OS</span></strong></div>
        <div>
          <p className="eyebrow">STAFF ACCESS</p>
          <h1>Sign in</h1>
          <p>Use your Lwendo staff account to access procurement operations.</p>
        </div>
        {location.state?.registrationComplete && (
          <p className="auth-success" role="status">Administrator registered. Sign in with your new account.</p>
        )}
        {(error || sessionError) && <p className="auth-error" role="alert">{error || sessionError}</p>}
        <label className="field">
          <span>Email address</span>
          <input autoComplete="username" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="field">
          <span>Password</span>
          <input autoComplete="current-password" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <Button type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}</Button>
        <p className="auth-card__hint">Need an account? Ask an administrator to create one.</p>
        <Link className="auth-card__setup-link" to="/register-admin">First administrator setup</Link>
      </form>
    </main>
  );
}
