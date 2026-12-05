import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useUI } from '../../context/UIContext.jsx';
import PropertyCard from '../../components/PropertyCard.jsx';
import Spinner from '../../components/Spinner.jsx';
import Icon from '../../components/Icons.jsx';
import { Stars } from '../../components/Stars.jsx';
import { DonutChart } from '../../components/Charts.jsx';

export default function MyProperties() {
  const { toast, confirm } = useUI();
  const [items, setItems] = useState(null);
  const [agents, setAgents] = useState([]);
  const [error, setError] = useState('');
  const [activity, setActivity] = useState(null);

  const load = useCallback(() => {
    api.get('/properties/manage/list').then(setItems).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    api.get('/users/agents').then(setAgents).catch(() => {});
    Promise.all([api.get('/inquiries'), api.get('/visits')])
      .then(([i, v]) => setActivity({ inquiries: i, visits: v }))
      .catch(() => {});
  }, [load]);

  const updateAvailability = async (p, availability) => {
    if (availability === p.availability) return;
    if (availability === 'Rented') {
      const ok = await confirm({
        title: 'Mark as rented?',
        message: 'The listing will disappear from public search. Existing inquiries and visits stay for your records.',
        confirmText: 'Mark rented',
      });
      if (!ok) return;
    }
    try {
      await api.patch(`/properties/${p._id}/availability`, { availability });
      toast(`Marked ${availability.toLowerCase()}`);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const assign = async (p, agentId) => {
    try {
      if (!agentId) {
        await api.del(`/assignments/property/${p._id}`);
        toast('Agent unassigned');
      } else {
        await api.post('/assignments', { propertyId: p._id, agentId });
        toast('Agent assigned');
      }
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const remove = async (p) => {
    const ok = await confirm({
      title: 'Delete this listing?',
      message: `“${p.title}” and all of its photos, inquiries and visit requests will be permanently removed.`,
      confirmText: 'Delete listing',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/properties/${p._id}`);
      toast('Listing deleted');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1>My properties</h1>
          <p>New and edited listings are reviewed by an admin before going public.</p>
        </div>
        <Link to="/owner/properties/new" className="btn btn-primary">+ Add listing</Link>
      </div>

      {items && items.length > 0 && (() => {
        const count = (key, val) => items.filter((p) => p[key] === val).length;
        const rated = items.filter((p) => p.ratingCount > 0);
        const avg = rated.length ? rated.reduce((s, p) => s + p.ratingAvg, 0) / rated.length : 0;
        const visitCount = (s) => (activity ? activity.visits.filter((v) => v.status === s).length : 0);
        return (
          <div className="grid cols-4 charts-row" style={{ marginBottom: '1.5rem' }}>
            <DonutChart
              title="Listing status"
              data={['Approved', 'Pending', 'Rejected'].map((s) => ({ label: s, value: count('status', s) }))}
            />
            <DonutChart
              title="Availability"
              data={['Available', 'Rented', 'Unavailable'].map((s) => ({ label: s, value: count('availability', s) }))}
            />
            <DonutChart
              title="Visit requests"
              data={['Pending', 'Confirmed', 'Completed', 'Rejected'].map((s) => ({ label: s, value: visitCount(s) }))}
            />
            <div className="card stat">
              <span className="ico"><Icon name="chat" size={20} /></span>
              <span className="num">{activity ? activity.inquiries.length : '—'}</span>
              <span className="label">Inquiries received</span>
              <div className="row" style={{ marginTop: '0.6rem' }}>
                <Stars value={avg} size={15} />
                <span className="small muted">{rated.length ? `${avg.toFixed(1)} avg rating` : 'No reviews yet'}</span>
              </div>
            </div>
          </div>
        );
      })()}

      {error && <div className="form-error">{error}</div>}
      {!items && !error ? (
        <Spinner />
      ) : items && items.length === 0 ? (
        <div className="empty">
          <h3>You haven&apos;t listed anything yet</h3>
          <p>Add your first property with photos and it will be sent for admin approval.</p>
          <Link to="/owner/properties/new" className="btn btn-primary">Create your first listing</Link>
        </div>
      ) : (
        <div className="grid cols-3">
          {items?.map((p) => (
            <PropertyCard key={p._id} property={p} showStatus>
              {p.status === 'Rejected' && p.reviewNote && <div className="note-staff"><b>Admin note:</b> {p.reviewNote}</div>}
              <div className="field">
                <label htmlFor={`av-${p._id}`}>Availability</label>
                <select id={`av-${p._id}`} className="input" value={p.availability} onChange={(e) => updateAvailability(p, e.target.value)}>
                  <option>Available</option>
                  <option>Rented</option>
                  <option>Unavailable</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor={`ag-${p._id}`}>Assigned agent</label>
                <select id={`ag-${p._id}`} className="input" value={p.assignedAgent?._id || ''} onChange={(e) => assign(p, e.target.value)}>
                  <option value="">— No agent —</option>
                  {agents.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
                </select>
              </div>
              <div className="row">
                <Link to={`/owner/properties/${p._id}/edit`} className="btn btn-outline btn-sm">Edit</Link>
                <button className="btn btn-danger btn-sm" onClick={() => remove(p)}>Delete</button>
              </div>
            </PropertyCard>
          ))}
        </div>
      )}
    </div>
  );
}
