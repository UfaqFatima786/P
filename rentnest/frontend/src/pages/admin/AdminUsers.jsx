import { useCallback, useEffect, useState } from 'react';
import { api, qs } from '../../lib/api.js';
import { fmtCreated } from '../../lib/format.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useUI } from '../../context/UIContext.jsx';
import Modal from '../../components/Modal.jsx';
import Spinner from '../../components/Spinner.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

const ROLES = ['admin', 'owner', 'agent', 'tenant'];

function CreateUserModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'tenant' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) return setError('Enter the full name.');
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError('Enter a valid email.');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    setBusy(true);
    try {
      await api.post('/users', { ...form, name: form.name.trim(), email: form.email.trim() });
      onCreated();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Create user" onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="field"><label htmlFor="cu-name">Full name</label><input id="cu-name" className="input" value={form.name} onChange={set('name')} /></div>
        <div className="form-grid">
          <div className="field"><label htmlFor="cu-email">Email</label><input id="cu-email" className="input" type="email" value={form.email} onChange={set('email')} /></div>
          <div className="field"><label htmlFor="cu-phone">Phone</label><input id="cu-phone" className="input" value={form.phone} onChange={set('phone')} /></div>
        </div>
        <div className="form-grid">
          <div className="field"><label htmlFor="cu-pw">Temporary password</label><input id="cu-pw" className="input" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} /></div>
          <div className="field">
            <label htmlFor="cu-role">Role</label>
            <select id="cu-role" className="input" value={form.role} onChange={set('role')}>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create user'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminUsers() {
  const { user: me } = useAuth();
  const { toast, confirm } = useUI();
  const [users, setUsers] = useState(null);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    api.get(`/users${qs({ search, role })}`).then(setUsers).catch((e) => setError(e.message));
  }, [search, role]);

  useEffect(() => {
    const t = setTimeout(load, 250); // debounce typing
    return () => clearTimeout(t);
  }, [load]);

  const changeRole = async (u, next) => {
    if (next === u.role) return;
    const ok = await confirm({
      title: 'Change role?',
      message: `${u.name} will become ${next === 'admin' ? 'an' : 'a'} ${next} and their permissions change immediately.`,
      confirmText: 'Change role',
    });
    if (!ok) return load();
    try {
      await api.put(`/users/${u._id}`, { role: next });
      toast('Role updated');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const toggle = async (u) => {
    const suspending = u.isActive;
    const ok = await confirm({
      title: suspending ? 'Suspend account?' : 'Reactivate account?',
      message: suspending
        ? `${u.name} will be signed out of every request and won't be able to log in.`
        : `${u.name} will be able to log in again.`,
      confirmText: suspending ? 'Suspend' : 'Activate',
      danger: suspending,
    });
    if (!ok) return;
    try {
      await api.patch(`/users/${u._id}/status`, { isActive: !u.isActive });
      toast(suspending ? 'Account suspended' : 'Account activated');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1>Manage users</h1>
          <p>Create accounts, change roles, activate or suspend.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>+ Create user</button>
      </div>

      <div className="row" style={{ marginBottom: '1rem' }}>
        <div className="field" style={{ flex: 1, minWidth: 220 }}>
          <label className="sr-only" htmlFor="u-search">Search users</label>
          <input id="u-search" className="input" placeholder="Search by name or email…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="field" style={{ minWidth: 150 }}>
          <label className="sr-only" htmlFor="u-role">Filter by role</label>
          <select id="u-role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All roles</option>
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="form-error">{error}</div>}
      {!users && !error ? (
        <Spinner />
      ) : users && users.length === 0 ? (
        <div className="empty"><h3>No users found</h3></div>
      ) : (
        users && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
              <tbody>
                {users.map((u) => {
                  const self = u._id === me._id;
                  return (
                    <tr key={u._id}>
                      <td><strong>{u.name}</strong>{self && <span className="muted"> (you)</span>}<div className="muted small">{u.email}{u.phone ? ` · ${u.phone}` : ''}</div></td>
                      <td>
                        <select className="input" style={{ minWidth: 110, padding: '0.35rem 0.6rem' }} value={u.role} disabled={self} onChange={(e) => changeRole(u, e.target.value)} aria-label={`Role for ${u.name}`}>
                          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </td>
                      <td><StatusBadge status={u.isActive ? 'Active' : 'Suspended'} /></td>
                      <td>{fmtCreated(u.createdAt)}</td>
                      <td>
                        <button className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-success'}`} disabled={self} onClick={() => toggle(u)}>
                          {u.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {creating && (
        <CreateUserModal
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            toast('User created');
            load();
          }}
        />
      )}
    </div>
  );
}
