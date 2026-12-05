import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { initials } from '../lib/format.js';
import ImageUploader from '../components/ImageUploader.jsx';

export default function Profile() {
  const { user, setUser } = useAuth();
  const { toast } = useUI();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '' });
  const [image, setImage] = useState(user.profileImageUrl ? [{ url: user.profileImageUrl, fileId: user.profileImageFileId }] : []);
  const [pw, setPw] = useState({ currentPassword: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) return setError('Name must be at least 2 characters.');
    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      profileImageUrl: image[0]?.url || '',
      profileImageFileId: image[0]?.fileId || '',
    };
    if (pw.password) {
      if (pw.password.length < 6) return setError('New password must be at least 6 characters.');
      payload.password = pw.password;
      payload.currentPassword = pw.currentPassword;
    }
    setBusy(true);
    try {
      const updated = await api.put(`/users/${user._id}`, payload);
      setUser(updated);
      setPw({ currentPassword: '', password: '' });
      toast('Profile updated');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page container" style={{ maxWidth: 760 }}>
      <div className="page-head">
        <div>
          <h1>My profile</h1>
          <p>Signed in as <strong>{user.email}</strong> · <span style={{ textTransform: 'capitalize' }}>{user.role}</span></p>
        </div>
      </div>
      <form className="card stack" onSubmit={save}>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="row" style={{ gap: '1.25rem', alignItems: 'flex-start' }}>
          <span className="avatar lg">{image[0] ? <img src={image[0].url} alt="Profile" /> : initials(user.name)}</span>
          <div style={{ flex: 1, minWidth: 220 }}>
            <ImageUploader images={image} onChange={setImage} max={1} label="Upload profile photo" />
          </div>
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="p-name">Full name</label>
            <input id="p-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="p-phone">Phone</label>
            <input id="p-phone" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
        </div>
        <h3 style={{ marginBottom: 0 }}>Change password <span className="muted small">(optional)</span></h3>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="p-cur">Current password</label>
            <input id="p-cur" className="input" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="p-new">New password</label>
            <input id="p-new" className="input" type="password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
          </div>
        </div>
        <div><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div>
      </form>
    </div>
  );
}
