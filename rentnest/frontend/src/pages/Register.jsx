import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../lib/format.js';
import { Brand } from '../components/Navbar.jsx';
import Icon from '../components/Icons.jsx';

const ROLES = [
  { key: 'tenant', icon: 'search', label: 'Tenant', hint: 'I want to rent' },
  { key: 'owner', icon: 'home', label: 'Owner', hint: 'I list properties' },
  { key: 'agent', icon: 'users', label: 'Agent', hint: 'I manage viewings' },
];

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const initialRole = ROLES.some((r) => r.key === sp.get('role')) ? sp.get('role') : 'tenant';
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '', role: initialRole });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) return setError('Please enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError('Please enter a valid email address.');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const u = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        role: form.role,
      });
      navigate(homeFor(u.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <aside className="auth-side">
        <h2>Your next chapter starts here.</h2>
        <p>Create an account to search homes, list properties or manage viewings — all in one place.</p>
        <ul>
          <li><Icon name="check" /> Free to join</li>
          <li><Icon name="check" /> Admin-approved listings only</li>
          <li><Icon name="check" /> Passwords are hashed &amp; never shared</li>
        </ul>
      </aside>
      <div className="auth-form-wrap">
        <div className="auth-card stack">
          <div>
            <Brand />
            <h1 style={{ marginTop: '1.25rem' }}>Create your account</h1>
            <p className="muted">Choose your role, then fill in your details.</p>
          </div>
          <form className="stack" onSubmit={submit} noValidate>
            {error && <div className="form-error" role="alert">{error}</div>}
            <div role="radiogroup" aria-label="Account type" className="role-tiles">
              {ROLES.map((r) => (
                <button
                  type="button"
                  key={r.key}
                  role="radio"
                  aria-checked={form.role === r.key}
                  className={`role-tile ${form.role === r.key ? 'selected' : ''}`}
                  onClick={() => setForm({ ...form, role: r.key })}
                >
                  <Icon name={r.icon} size={22} />
                  {r.label}
                  <small>{r.hint}</small>
                </button>
              ))}
            </div>
            <div className="field">
              <label htmlFor="name">Full name</label>
              <input id="name" className="input" autoComplete="name" value={form.name} onChange={set('name')} placeholder="Ayesha Khan" />
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="email">Email</label>
                <input id="email" className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@example.com" />
              </div>
              <div className="field">
                <label htmlFor="phone">Phone <span className="muted">(optional)</span></label>
                <input id="phone" className="input" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="03xx-xxxxxxx" />
              </div>
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="password">Password</label>
                <input id="password" className="input" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} placeholder="Min. 6 characters" />
              </div>
              <div className="field">
                <label htmlFor="confirm">Confirm password</label>
                <input id="confirm" className="input" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
              </div>
            </div>
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
          </form>
          <p className="center muted" style={{ margin: 0 }}>
            Already registered? <Link to="/login">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
