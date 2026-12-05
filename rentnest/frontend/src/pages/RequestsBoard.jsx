import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, qs } from '../lib/api.js';
import { fmtCreated, fmtDate, fmtTime, toDateInput, todayISO } from '../lib/format.js';
import { useUI } from '../context/UIContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Modal from '../components/Modal.jsx';
import { StarInput, Stars } from '../components/Stars.jsx';
import Spinner from '../components/Spinner.jsx';

const INQUIRY_STATUSES = ['New', 'Contacted', 'Closed'];
const VISIT_STATUSES = ['Pending', 'Confirmed', 'Rescheduled', 'Rejected', 'Cancelled', 'Completed'];

// One modal for the three staff actions: reschedule a visit, reject a visit, edit an internal note.
function ActionModal({ action, onClose, onSubmit }) {
  const { type, item } = action;
  const [date, setDate] = useState(toDateInput(item.preferredDate));
  const [time, setTime] = useState(item.preferredTime || '');
  const [message, setMessage] = useState('');
  const [note, setNote] = useState(item.internalNote || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const titles = { reschedule: 'Reschedule visit', reject: 'Reject visit request', note: 'Internal note' };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    let body;
    if (type === 'reschedule') {
      if (!date || !time) return setError('Choose a new date and time.');
      body = { status: 'Rescheduled', preferredDate: date, preferredTime: time, responseMessage: message };
    } else if (type === 'reject') {
      body = { status: 'Rejected', responseMessage: message };
    } else {
      body = { internalNote: note };
    }
    setBusy(true);
    try {
      await onSubmit(body);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={titles[type]} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="muted" style={{ margin: 0 }}>{item.property?.title}</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        {type === 'reschedule' && (
          <div className="form-grid">
            <div className="field">
              <label htmlFor="r-date">New date</label>
              <input id="r-date" className="input" type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="r-time">New time</label>
              <input id="r-time" className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
        )}
        {(type === 'reschedule' || type === 'reject') && (
          <div className="field">
            <label htmlFor="r-msg">Message to tenant <span className="muted">(optional)</span></label>
            <textarea id="r-msg" className="input" maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={type === 'reject' ? 'Reason for rejecting…' : 'Why the new time?'} />
          </div>
        )}
        {type === 'note' && (
          <div className="field">
            <label htmlFor="r-note">Visible to owner and agent only</label>
            <textarea id="r-note" className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an internal note…" />
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className={`btn ${type === 'reject' ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>
            {busy ? 'Saving…' : type === 'reject' ? 'Reject request' : type === 'reschedule' ? 'Send new time' : 'Save note'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// Tenant rates a property after a COMPLETED visit.
function ReviewModal({ visit, onClose, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!rating) return setError('Please choose a star rating.');
    setBusy(true);
    try {
      await api.post('/reviews', { visitId: visit._id, rating, comment: comment.trim() });
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Rate your visit" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="muted" style={{ margin: 0 }}>{visit.property?.title}</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        <StarInput value={rating} onChange={setRating} />
        <div className="field">
          <label htmlFor="rv-comment">Your review <span className="muted">(optional)</span></label>
          <textarea id="rv-comment" className="input" maxLength={600} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How was the property and the visit?" />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Posting…' : 'Post review'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function RequestsBoard({ role, mode = 'both', title, subtitle }) {
  const { toast, confirm } = useUI();
  const isStaff = role === 'owner' || role === 'agent';
  const tabs = mode === 'both' ? ['inquiries', 'visits'] : [mode];

  const [tab, setTab] = useState(tabs[0]);
  const [inquiries, setInquiries] = useState([]);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [action, setAction] = useState(null);
  const [reviewing, setReviewing] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [i, v] = await Promise.all([
        mode !== 'visits' ? api.get('/inquiries') : [],
        mode !== 'inquiries' ? api.get('/visits') : [],
      ]);
      setInquiries(i);
      setVisits(v);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  const patch = async (path, body, success) => {
    try {
      await api.patch(path, body);
      toast(success);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const setInquiryStatus = (i, status) => patch(`/inquiries/${i._id}/status`, { status }, `Inquiry marked ${status.toLowerCase()}`);

  const confirmVisit = (v) => patch(`/visits/${v._id}/status`, { status: 'Confirmed' }, 'Visit confirmed');
  const completeVisit = (v) => patch(`/visits/${v._id}/status`, { status: 'Completed' }, 'Visit marked completed');

  const cancelVisit = async (v) => {
    const ok = await confirm({
      title: 'Cancel this visit request?',
      message: `Your request for “${v.property?.title}” will be cancelled.`,
      confirmText: 'Cancel request',
      danger: true,
    });
    if (ok) patch(`/visits/${v._id}/status`, { status: 'Cancelled' }, 'Visit request cancelled');
  };

  const submitAction = async (body) => {
    const kind = action.kind === 'inquiry' ? 'inquiries' : 'visits';
    const path = `/${kind}/${action.item._id}/status`;
    await api.patch(path, body);
    toast(body.internalNote !== undefined && !body.status ? 'Note saved' : 'Visit updated');
    setAction(null);
    await load();
  };

  const statuses = tab === 'inquiries' ? INQUIRY_STATUSES : VISIT_STATUSES;
  const list = (tab === 'inquiries' ? inquiries : visits).filter((x) => !filter || x.status === filter);

  const TenantInfo = ({ t }) =>
    role === 'tenant' || !t ? null : (
      <span>
        <b>{t.name}</b> · {t.email}
        {t.phone ? ` · ${t.phone}` : ''}
      </span>
    );

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
      </div>

      <div className="row between" style={{ marginBottom: '1.25rem' }}>
        {tabs.length > 1 ? (
          <div className="tabs" role="tablist">
            {tabs.map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => { setTab(t); setFilter(''); }}>
                {t === 'inquiries' ? `Inquiries (${inquiries.length})` : `Visit requests (${visits.length})`}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <div className="field" style={{ minWidth: 170 }}>
          <label className="sr-only" htmlFor="rb-filter">Filter by status</label>
          <select id="rb-filter" className="input" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}

      {loading ? (
        <Spinner />
      ) : list.length === 0 ? (
        <div className="empty">
          <h3>Nothing here yet</h3>
          <p>
            {role === 'tenant'
              ? 'Find a property you like and send an inquiry or request a visit.'
              : filter
              ? 'No requests match this status.'
              : 'New requests will show up here.'}
          </p>
          {role === 'tenant' && <Link to="/properties" className="btn btn-primary">Browse homes</Link>}
        </div>
      ) : (
        <div className="stack">
          {list.map((item) => (
            <article className="card req-card" key={item._id}>
              <div className="req-top">
                <div>
                  <h3 style={{ margin: 0 }}>
                    {item.property ? <Link to={`/properties/${item.property._id}`}>{item.property.title}</Link> : 'Property removed'}
                  </h3>
                  <div className="muted small">{item.property?.location}</div>
                </div>
                <StatusBadge status={item.status} />
              </div>

              <div className="req-meta">
                <TenantInfo t={item.tenant} />
                {tab === 'visits' && (
                  <span>
                    <b>{fmtDate(item.preferredDate)}</b> at <b>{fmtTime(item.preferredTime)}</b>
                  </span>
                )}
                <span>Sent {fmtCreated(item.createdAt)}</span>
                {item.reviewedBy && <span>Handled by <b>{item.reviewedBy.name}</b></span>}
              </div>

              {item.message && <div className="quote">{item.message}</div>}
              {tab === 'visits' && item.responseMessage && (
                <div className="quote"><b>Response:</b> {item.responseMessage}</div>
              )}
              {role !== 'tenant' && item.internalNote && <div className="note-staff"><b>Internal note:</b> {item.internalNote}</div>}

              {/* Actions */}
              {isStaff && tab === 'inquiries' && (
                <div className="row">
                  {item.status === 'New' && <button className="btn btn-primary btn-sm" onClick={() => setInquiryStatus(item, 'Contacted')}>Mark contacted</button>}
                  {item.status !== 'Closed' && <button className="btn btn-outline btn-sm" onClick={() => setInquiryStatus(item, 'Closed')}>Close</button>}
                  {item.status === 'Closed' && <button className="btn btn-outline btn-sm" onClick={() => setInquiryStatus(item, 'New')}>Reopen</button>}
                  <button className="btn btn-ghost btn-sm" onClick={() => setAction({ type: 'note', kind: 'inquiry', item })}>
                    {item.internalNote ? 'Edit note' : 'Add note'}
                  </button>
                </div>
              )}

              {isStaff && tab === 'visits' && (
                <div className="row">
                  {['Pending', 'Rescheduled', 'Confirmed'].includes(item.status) && (
                    <>
                      {item.status !== 'Confirmed' && <button className="btn btn-success btn-sm" onClick={() => confirmVisit(item)}>Confirm</button>}
                      {item.status === 'Confirmed' && <button className="btn btn-success btn-sm" onClick={() => completeVisit(item)}>Mark completed</button>}
                      <button className="btn btn-outline btn-sm" onClick={() => setAction({ type: 'reschedule', kind: 'visit', item })}>Reschedule</button>
                      <button className="btn btn-danger btn-sm" onClick={() => setAction({ type: 'reject', kind: 'visit', item })}>Reject</button>
                    </>
                  )}
                  <button className="btn btn-ghost btn-sm" onClick={() => setAction({ type: 'note', kind: 'visit', item })}>
                    {item.internalNote ? 'Edit note' : 'Add note'}
                  </button>
                </div>
              )}

              {role === 'tenant' && tab === 'visits' && item.status === 'Pending' && (
                <div><button className="btn btn-danger btn-sm" onClick={() => cancelVisit(item)}>Cancel request</button></div>
              )}

              {role === 'tenant' && tab === 'visits' && item.status === 'Completed' && (
                item.reviewed ? (
                  <div className="row small muted"><Stars value={5} size={14} /> You reviewed this visit. Thank you!</div>
                ) : (
                  <div><button className="btn btn-primary btn-sm" onClick={() => setReviewing(item)}>Rate this visit</button></div>
                )
              )}
            </article>
          ))}
        </div>
      )}

      {action && <ActionModal action={action} onClose={() => setAction(null)} onSubmit={submitAction} />}
      {reviewing && (
        <ReviewModal
          visit={reviewing}
          onClose={() => setReviewing(null)}
          onDone={() => {
            setReviewing(null);
            toast('Thanks! Your review is live.');
            load();
          }}
        />
      )}
    </div>
  );
}
