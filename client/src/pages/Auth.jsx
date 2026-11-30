import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Field } from '../components/ui.jsx';

function useRedirectAfterAuth() {
  const navigate = useNavigate();
  const location = useLocation();
  return () => navigate(location.state?.from || '/dashboard', { replace: true });
}

export function Login() {
  const { login } = useAuth();
  const done = useRedirectAfterAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(form.email, form.password);
      done();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={submit} noValidate>
        <h1>Welcome back</h1>
        <p className="muted">Log in to continue your learning streak.</p>
        {error && <div className="alert alert-error" role="alert">{error.message}</div>}
        <Field label="Email" htmlFor="email" error={error?.fieldErrors?.email}>
          <input id="email" type="email" autoComplete="email" required value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password" htmlFor="password" error={error?.fieldErrors?.password}>
          <input id="password" type="password" autoComplete="current-password" required value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="muted center">New here? <Link to="/register">Create an account</Link></p>
        <p className="demo-hint">Demo account: <code>demo@torahtime.dev</code> / <code>Demo12345</code></p>
      </form>
    </div>
  );
}

function passwordChecks(pw) {
  return [
    { ok: pw.length >= 8, label: '8+ characters' },
    { ok: /[A-Za-z]/.test(pw), label: 'a letter' },
    { ok: /\d/.test(pw), label: 'a number' },
  ];
}

export function Register() {
  const { register } = useAuth();
  const done = useRedirectAfterAuth();
  const [form, setForm] = useState({ displayName: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const checks = passwordChecks(form.password);
  const mismatch = form.confirm && form.confirm !== form.password;

  const submit = async e => {
    e.preventDefault();
    if (mismatch || !checks.every(c => c.ok)) return;
    setBusy(true);
    setError(null);
    try {
      await register(form);
      done();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const set = k => e => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={submit} noValidate>
        <h1>Create your account</h1>
        <p className="muted">Track your learning, build streaks and save passages.</p>
        {error && <div className="alert alert-error" role="alert">{error.message}</div>}
        <Field label="Name" htmlFor="displayName" error={error?.fieldErrors?.displayName}>
          <input id="displayName" autoComplete="name" required maxLength={60} value={form.displayName} onChange={set('displayName')} />
        </Field>
        <Field label="Email" htmlFor="email" error={error?.fieldErrors?.email}>
          <input id="email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={error?.fieldErrors?.password}>
          <input id="password" type="password" autoComplete="new-password" required value={form.password} onChange={set('password')} />
        </Field>
        <ul className="pw-checks" aria-label="Password requirements">
          {checks.map(c => <li key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? '✓' : '○'} {c.label}</li>)}
        </ul>
        <Field label="Confirm password" htmlFor="confirm" error={mismatch ? 'Passwords do not match' : null}>
          <input id="confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy || mismatch || !checks.every(c => c.ok) || !form.email || !form.displayName}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        <p className="muted center">Already have an account? <Link to="/login">Log in</Link></p>
      </form>
    </div>
  );
}
