import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Field } from '../ui.jsx';

const DEMO = [
  { label: 'COPC Coordinator', email: 'f.flor@msunaawan.edu.ph' },
  { label: 'Program Head', email: 'c.estopo@msunaawan.edu.ph' },
  { label: 'Faculty Member', email: 'j.emperio@msunaawan.edu.ph' },
];

export default function Login() {
  const { user, login, notice } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) { setError('Enter your university email and password.'); return; }
    setBusy(true);
    try {
      await login(email, password);
      nav('/', { replace: true });
    } catch (ex) {
      setError(ex.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <section className="login-brand" aria-label="About COPC Monitor">
        <strong>COPC Monitor</strong>
        <h1>Know where every program stands before CHED asks.</h1>
        <ul>
          <li>Upload supporting evidence per indicator</li>
          <li>Review evidence, set the internal assessment, leave remarks</li>
          <li>Keep semester records and compile reports</li>
        </ul>
      </section>
      <section className="login-form">
        <form className="login-card" onSubmit={submit} noValidate>
          <h2>Sign in</h2>
          <p className="muted">Use the account created by your administrator.</p>
          {(error || notice) && <div className={`notice ${error ? 'error' : 'info'}`} role="alert">{error || notice}</div>}
          <Field label="University email">
            <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@msunaawan.edu.ph" />
          </Field>
          <Field label="Password">
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <button className="btn primary block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="muted small center">Need access? Ask the COPC Coordinator to create your account.</p>
        </form>
        <details className="login-demo">
          <summary>Sample accounts for the demo</summary>
          <p className="muted small">Password for all: <code>password123</code>. Click a role to fill the form.</p>
          <div className="demo-buttons">
            {DEMO.map((d) => (
              <button key={d.email} type="button" className="btn small" onClick={() => { setEmail(d.email); setPassword('password123'); setError(''); }}>{d.label}</button>
            ))}
          </div>
        </details>
      </section>
    </div>
  );
}
