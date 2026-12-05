import { useCallback, useEffect, useState } from 'react';
import { api, qs } from '../../lib/api.js';
import { useUI } from '../../context/UIContext.jsx';
import PropertyCard from '../../components/PropertyCard.jsx';
import Modal from '../../components/Modal.jsx';
import Spinner from '../../components/Spinner.jsx';

const FILTERS = ['Pending', 'Approved', 'Rejected', 'All'];

export default function AdminListings() {
  const { toast, confirm } = useUI();
  const [filter, setFilter] = useState('Pending');
  const [items, setItems] = useState(null);
  const [agents, setAgents] = useState([]);
  const [error, setError] = useState('');
  const [rejecting, setRejecting] = useState(null);
  const [note, setNote] = useState('');

  const load = useCallback(() => {
    setItems(null);
    api
      .get(`/properties/manage/list${qs({ status: filter === 'All' ? '' : filter })}`)
      .then(setItems)
      .catch((e) => setError(e.message));
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    api.get('/users/agents').then(setAgents).catch(() => {});
  }, []);

  const review = async (p, status, reviewNote = '') => {
    try {
      await api.patch(`/properties/${p._id}/review`, { status, note: reviewNote });
      toast(status === 'Approved' ? 'Listing approved — now visible in search' : 'Listing rejected');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const approve = async (p) => {
    const ok = await confirm({ title: 'Approve listing?', message: `“${p.title}” will appear in public search while it is marked Available.`, confirmText: 'Approve' });
    if (ok) review(p, 'Approved');
  };

  const submitReject = async (e) => {
    e.preventDefault();
    await review(rejecting, 'Rejected', note.trim());
    setRejecting(null);
    setNote('');
  };

  const remove = async (p) => {
    const ok = await confirm({
      title: 'Remove listing?',
      message: `“${p.title}” and its photos, inquiries and visit requests will be permanently deleted.`,
      confirmText: 'Remove',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/properties/${p._id}`);
      toast('Listing removed');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const assign = async (p, agentId) => {
    try {
      if (!agentId) await api.del(`/assignments/property/${p._id}`);
      else await api.post('/assignments', { propertyId: p._id, agentId });
      toast(agentId ? 'Agent assigned' : 'Agent unassigned');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1>Review listings</h1>
          <p>Only Approved and Available listings appear in public search.</p>
        </div>
        <div className="tabs" role="tablist">
          {FILTERS.map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
      </div>

      {error && <div className="form-error">{error}</div>}
      {!items && !error ? (
        <Spinner />
      ) : items && items.length === 0 ? (
        <div className="empty"><h3>No {filter === 'All' ? '' : filter.toLowerCase()} listings</h3><p>Nothing to show here right now.</p></div>
      ) : (
        <div className="grid cols-3">
          {items?.map((p) => (
            <PropertyCard key={p._id} property={p} showStatus>
              <div className="small muted">Owner: <strong>{p.owner?.name}</strong> · {p.owner?.email}</div>
              {p.reviewNote && <div className="note-staff"><b>Note:</b> {p.reviewNote}</div>}
              <div className="field">
                <label htmlFor={`ag-${p._id}`}>Assigned agent</label>
                <select id={`ag-${p._id}`} className="input" value={p.assignedAgent?._id || ''} onChange={(e) => assign(p, e.target.value)}>
                  <option value="">— No agent —</option>
                  {agents.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
                </select>
              </div>
              <div className="row">
                {p.status !== 'Approved' && <button className="btn btn-success btn-sm" onClick={() => approve(p)}>Approve</button>}
                {p.status !== 'Rejected' && <button className="btn btn-outline btn-sm" onClick={() => setRejecting(p)}>Reject</button>}
                <button className="btn btn-danger btn-sm" onClick={() => remove(p)}>Remove</button>
              </div>
            </PropertyCard>
          ))}
        </div>
      )}

      {rejecting && (
        <Modal title="Reject listing" onClose={() => setRejecting(null)}>
          <form className="stack" onSubmit={submitReject}>
            <p className="muted" style={{ margin: 0 }}>{rejecting.title}</p>
            <div className="field">
              <label htmlFor="rej-note">Reason for the owner <span className="muted">(optional)</span></label>
              <textarea id="rej-note" className="input" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please add clearer photos" />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setRejecting(null)}>Cancel</button>
              <button className="btn btn-danger">Reject listing</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
