import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { money, todayISO, fmtCreated } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { useFavorites } from '../context/FavoritesContext.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import Gallery from '../components/Gallery.jsx';
import MapView from '../components/MapView.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { Stars } from '../components/Stars.jsx';
import Spinner from '../components/Spinner.jsx';
import Icon from '../components/Icons.jsx';

function PersonRow({ label, person }) {
  if (!person) return null;
  return (
    <div className="row" style={{ gap: '0.6rem' }}>
      <span className="avatar">{person.profileImageUrl ? <img src={person.profileImageUrl} alt="" /> : person.name?.[0]}</span>
      <div>
        <div className="small muted">{label}</div>
        <strong>{person.name}</strong>
      </div>
    </div>
  );
}

function RequestPanel({ property }) {
  const { toast } = useUI();
  const navigate = useNavigate();
  const [tab, setTab] = useState('visit');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [inq, setInq] = useState('');
  const [visit, setVisit] = useState({ preferredDate: '', preferredTime: '', message: '' });

  const sendInquiry = async (e) => {
    e.preventDefault();
    setError('');
    if (inq.trim().length < 3) return setError('Please write a short message.');
    setBusy(true);
    try {
      await api.post('/inquiries', { propertyId: property._id, message: inq.trim() });
      toast('Inquiry sent! You can track it in My requests.');
      setInq('');
      navigate('/tenant/requests');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sendVisit = async (e) => {
    e.preventDefault();
    setError('');
    if (!visit.preferredDate || !visit.preferredTime) return setError('Please choose a date and a time.');
    setBusy(true);
    try {
      await api.post('/visits', { propertyId: property._id, ...visit });
      toast('Visit requested! The owner or agent will respond soon.');
      navigate('/tenant/requests');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'visit'} className={tab === 'visit' ? 'active' : ''} onClick={() => { setTab('visit'); setError(''); }}>Request a visit</button>
        <button role="tab" aria-selected={tab === 'inquiry'} className={tab === 'inquiry' ? 'active' : ''} onClick={() => { setTab('inquiry'); setError(''); }}>Send inquiry</button>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {tab === 'visit' ? (
        <form className="stack" onSubmit={sendVisit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="v-date">Preferred date</label>
              <input id="v-date" className="input" type="date" min={todayISO()} value={visit.preferredDate} onChange={(e) => setVisit({ ...visit, preferredDate: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="v-time">Preferred time</label>
              <input id="v-time" className="input" type="time" value={visit.preferredTime} onChange={(e) => setVisit({ ...visit, preferredTime: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="v-msg">Message <span className="muted">(optional)</span></label>
            <textarea id="v-msg" className="input" maxLength={500} placeholder="Anything the owner should know?" value={visit.message} onChange={(e) => setVisit({ ...visit, message: e.target.value })} />
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Sending…' : 'Request visit'}</button>
        </form>
      ) : (
        <form className="stack" onSubmit={sendInquiry}>
          <div className="field">
            <label htmlFor="i-msg">Your message</label>
            <textarea id="i-msg" className="input" maxLength={1000} placeholder="Ask about rent, availability, utilities…" value={inq} onChange={(e) => setInq(e.target.value)} />
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Sending…' : 'Send inquiry'}</button>
        </form>
      )}
    </div>
  );
}

function Reviews({ propertyId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get(`/reviews/property/${propertyId}`).then(setData).catch(() => setData({ items: [], count: 0, average: 0 }));
  }, [propertyId]);

  if (!data) return null;
  return (
    <div>
      <div className="row" style={{ marginBottom: '0.6rem' }}>
        <h3 style={{ margin: 0 }}>Tenant reviews</h3>
        {data.count > 0 && (
          <span className="row" style={{ gap: '0.4rem' }}>
            <Stars value={data.average} /> <strong>{data.average.toFixed(1)}</strong>
            <span className="muted small">({data.count})</span>
          </span>
        )}
      </div>
      {data.count === 0 ? (
        <p className="muted">No reviews yet. Tenants can review a property after a completed visit.</p>
      ) : (
        <div className="stack">
          {data.items.map((r) => (
            <div className="card flat" key={r._id}>
              <div className="row between">
                <div className="row" style={{ gap: '0.6rem' }}>
                  <span className="avatar">{r.tenant?.profileImageUrl ? <img src={r.tenant.profileImageUrl} alt="" /> : r.tenant?.name?.[0]}</span>
                  <div>
                    <strong>{r.tenant?.name || 'Tenant'}</strong>
                    <div className="small muted">{fmtCreated(r.createdAt)}</div>
                  </div>
                </div>
                <Stars value={r.rating} size={15} />
              </div>
              {r.comment && <p style={{ margin: '0.7rem 0 0' }}>{r.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PropertyDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const fav = useFavorites();
  const compare = useCompare();
  const [property, setProperty] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setProperty(null);
    setError('');
    api.get(`/properties/${id}`).then(setProperty).catch((e) => setError(e.message));
  }, [id, user?._id]);

  if (error)
    return (
      <div className="page container">
        <div className="empty">
          <h3>{error}</h3>
          <Link to="/properties" className="btn btn-primary">Browse homes</Link>
        </div>
      </div>
    );
  if (!property) return <Spinner />;

  const open = property.status === 'Approved' && property.availability === 'Available';
  const isStaffView = user && property.owner?.email !== undefined;
  const hasPin = typeof property.lat === 'number' && typeof property.lng === 'number';
  const saved = fav.ids.includes(property._id);
  const comparing = compare.ids.includes(property._id);

  let panel;
  if (!open) {
    panel = (
      <div className="note-staff">
        {property.status !== 'Approved'
          ? `This listing is ${property.status.toLowerCase()} and not visible to the public.`
          : `This property is currently ${property.availability.toLowerCase()}.`}
      </div>
    );
  } else if (!user) {
    panel = (
      <div className="stack">
        <p className="muted" style={{ margin: 0 }}>Create a free tenant account to send inquiries and request visits.</p>
        <Link to="/login" state={{ from: `/properties/${id}` }} className="btn btn-primary btn-block">Log in</Link>
        <Link to="/register?role=tenant" className="btn btn-outline btn-block">Create account</Link>
      </div>
    );
  } else if (user.role === 'tenant') {
    panel = <RequestPanel property={property} />;
  } else {
    panel = <p className="muted" style={{ margin: 0 }}>Only tenants can send inquiries or request visits. You&apos;re signed in as <strong>{user.role}</strong>.</p>;
  }

  return (
    <div className="page container">
      <p><Link to="/properties">← Back to listings</Link></p>
      <div className="detail-grid">
        <div className="stack" style={{ gap: '1.5rem' }}>
          <Gallery images={property.images} title={property.title} />
          <div>
            <div className="row" style={{ marginBottom: '0.6rem' }}>
              <StatusBadge status={property.availability} />
              {property.status !== 'Approved' && <StatusBadge status={property.status} />}
              <span className="chip">{property.propertyType}</span>
              {property.ratingCount > 0 && (
                <span className="rating-pill"><Icon name="star" size={13} fill="currentColor" /> {property.ratingAvg.toFixed(1)} <small>({property.ratingCount})</small></span>
              )}
            </div>
            <h1 style={{ fontSize: 'clamp(1.6rem,3.5vw,2.4rem)' }}>{property.title}</h1>
            <div className="loc" style={{ fontSize: '1rem' }}><Icon name="pin" /> {property.location}</div>
            {property.status === 'Approved' && (
              <div className="row" style={{ marginTop: '0.9rem' }}>
                {fav.enabled && (
                  <button className={`btn btn-sm ${saved ? 'btn-primary' : 'btn-outline'}`} onClick={() => fav.toggle(property._id)} aria-pressed={saved}>
                    <Icon name="heart" size={15} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved' : 'Save'}
                  </button>
                )}
                <button className={`btn btn-sm ${comparing ? 'btn-primary' : 'btn-outline'}`} onClick={() => compare.toggle(property._id)} aria-pressed={comparing}>
                  <Icon name="compare" size={15} /> {comparing ? 'In compare' : 'Compare'}
                </button>
                {compare.ids.length > 0 && <Link to="/compare" className="btn btn-ghost btn-sm">Open compare ({compare.ids.length})</Link>}
              </div>
            )}
          </div>
          <div className="card flat row" style={{ gap: '2rem' }}>
            <span className="row"><Icon name="bed" /> <strong>{property.bedrooms}</strong> bedrooms</span>
            <span className="row"><Icon name="bath" /> <strong>{property.bathrooms}</strong> bathrooms</span>
            <span className="row"><Icon name="area" /> <strong>{property.area.toLocaleString()}</strong> sq ft</span>
          </div>
          <div>
            <h3>About this property</h3>
            <p style={{ whiteSpace: 'pre-wrap' }}>{property.description}</p>
          </div>
          {property.amenities?.length > 0 && (
            <div>
              <h3>Amenities</h3>
              <div className="chips">{property.amenities.map((a) => <span className="chip" key={a}>{a}</span>)}</div>
            </div>
          )}
          {hasPin && (
            <div>
              <h3>Location on map</h3>
              <MapView items={[property]} height={320} />
            </div>
          )}
          {property.status === 'Approved' && <Reviews propertyId={property._id} />}
          {isStaffView && property.reviewNote && <div className="note-staff"><strong>Admin note:</strong> {property.reviewNote}</div>}
        </div>

        <aside className="card sticky-card stack">
          <div>
            <div className="rent" style={{ fontSize: '1.9rem' }}>{money(property.rent)} <small>/ month</small></div>
          </div>
          <PersonRow label="Listed by" person={property.owner} />
          <PersonRow label="Managing agent" person={property.assignedAgent} />
          <hr style={{ border: 0, borderTop: '1px solid var(--border)', width: '100%' }} />
          {panel}
        </aside>
      </div>
    </div>
  );
}
