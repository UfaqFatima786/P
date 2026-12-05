import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../lib/format.js';
import { Brand } from '../components/Navbar.jsx';
import Icon from '../components/Icons.jsx';

const DEMOS = [
  ['Admin', 'admin@rentnest.com', 'Admin@123'],
  ['Owner', 'owner@rentnest.com', 'Owner@123'],
  ['Agent', 'agent@rentnest.com', 'Agent@123'],
  ['Tenant', 'tenant@rentnest.com', 'Tenant@123'],
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email.trim() || !form.password) return setError('Please enter your email and password.');
    setBusy(true);
    try {
      const u = await login(form.email.trim(), form.password);
      navigate(location.state?.from || homeFor(u.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <aside className="auth-side">
        <h2>Welcome back to RentNest.</h2>
        <p>Pick up where you left off — your listings, inquiries and visit requests are waiting.</p>
        <ul>
          <li><Icon name="check" /> Role-based dashboards</li>
          <li><Icon name="check" /> Secure sign in</li>
          <li><Icon name="check" /> Track every request</li>
        </ul>
      </aside>
      <div className="auth-form-wrap">
        <div className="auth-card stack">
          <div>
            <Brand />
            <h1 style={{ marginTop: '1.25rem' }}>Log in</h1>
            <p className="muted">Enter your details to access your account.</p>
          </div>
          <form className="stack" onSubmit={submit} noValidate>
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" className="input" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input id="password" className="input" type="password" autoComplete="current-password" placeholder="••••••••" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
          </form>
          <p className="center muted" style={{ margin: 0 }}>
            New to RentNest? <Link to="/register">Create an account</Link>
          </p>
          <div className="demo-box">
            <strong>Demo accounts</strong> <span className="muted">(after running the seed script)</span>
            <div className="row" style={{ marginTop: '0.4rem' }}>
              {DEMOS.map(([label, email, password]) => (
                <button key={label} type="button" onClick={() => setForm({ email, password })}>{label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
