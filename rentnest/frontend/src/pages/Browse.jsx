import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { PROPERTY_TYPES } from '../lib/format.js';
import PropertyCard from '../components/PropertyCard.jsx';
import MapView from '../components/MapView.jsx';
import Icon from '../components/Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const FIELDS = ['location', 'propertyType', 'minRent', 'maxRent', 'bedrooms', 'sort'];

export default function Browse() {
  const { user } = useAuth();
  const [sp, setSp] = useSearchParams();
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((f) => [f, sp.get(f) || (f === 'sort' ? 'newest' : '')])));
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const view = sp.get('view') === 'map' ? 'map' : 'list';
  const page = Number(sp.get('page')) || 1;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const params = new URLSearchParams(sp);
    params.delete('view');
    if (view === 'map') {
      params.delete('page');
      params.set('map', '1');
    } else {
      params.set('limit', '9');
    }
    api
      .get(`/properties?${params.toString()}`)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [sp, view]);

  const apply = (e) => {
    e?.preventDefault();
    const min = Number(form.minRent);
    const max = Number(form.maxRent);
    if (form.minRent && form.maxRent && min > max) return setError('Min rent cannot be greater than max rent.');
    const next = {};
    FIELDS.forEach((f) => {
      if (form[f] && !(f === 'sort' && form[f] === 'newest')) next[f] = form[f];
    });
    if (view === 'map') next.view = 'map';
    setSp(next);
  };

  const reset = () => {
    setForm(Object.fromEntries(FIELDS.map((f) => [f, f === 'sort' ? 'newest' : ''])));
    setSp(view === 'map' ? { view: 'map' } : {});
  };

  const setView = (v) => {
    const next = new URLSearchParams(sp);
    next.delete('page');
    if (v === 'map') next.set('view', 'map');
    else next.delete('view');
    setSp(next);
  };

  const goPage = (p) => {
    const next = new URLSearchParams(sp);
    next.set('page', String(p));
    setSp(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1>{user?.role === 'tenant' ? 'Search properties' : 'Browse homes'}</h1>
          <p>
            Approved, available rentals only.{' '}
            {!loading && view === 'list' && data.total > 0 && `${data.total} found.`}
            {!loading && view === 'map' && `${data.items.length} with a map location.`}
          </p>
        </div>
        <div className="tabs" role="tablist" aria-label="View">
          <button role="tab" aria-selected={view === 'list'} className={view === 'list' ? 'active' : ''} onClick={() => setView('list')}>
            <Icon name="list" size={14} /> List
          </button>
          <button role="tab" aria-selected={view === 'map'} className={view === 'map' ? 'active' : ''} onClick={() => setView('map')}>
            <Icon name="map" size={14} /> Map
          </button>
        </div>
      </div>

      <form className="card filters" onSubmit={apply}>
        <div className="field wide">
          <label htmlFor="f-loc">Location</label>
          <input id="f-loc" className="input" placeholder="City, area or address" value={form.location} onChange={set('location')} />
        </div>
        <div className="field">
          <label htmlFor="f-type">Type</label>
          <select id="f-type" className="input" value={form.propertyType} onChange={set('propertyType')}>
            <option value="">Any type</option>
            {PROPERTY_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-min">Min rent (Rs.)</label>
          <input id="f-min" className="input" type="number" min="0" placeholder="0" value={form.minRent} onChange={set('minRent')} />
        </div>
        <div className="field">
          <label htmlFor="f-max">Max rent (Rs.)</label>
          <input id="f-max" className="input" type="number" min="0" placeholder="Any" value={form.maxRent} onChange={set('maxRent')} />
        </div>
        <div className="field">
          <label htmlFor="f-bed">Bedrooms</label>
          <select id="f-bed" className="input" value={form.bedrooms} onChange={set('bedrooms')}>
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>{n}+</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-sort">Sort by</label>
          <select id="f-sort" className="input" value={form.sort} onChange={set('sort')}>
            <option value="newest">Newest</option>
            <option value="rent_asc">Rent: low to high</option>
            <option value="rent_desc">Rent: high to low</option>
          </select>
        </div>
        <div className="row">
          <button className="btn btn-primary"><Icon name="search" size={16} /> Search</button>
          <button type="button" className="btn btn-ghost" onClick={reset}>Reset</button>
        </div>
      </form>

      {error && <div className="form-error" role="alert" style={{ marginBottom: '1rem' }}>{error}</div>}

      {view === 'map' ? (
        <>
          <MapView items={data.items} height={560} />
          {!loading && data.items.length === 0 && (
            <p className="muted center" style={{ marginTop: '1rem' }}>
              No matching properties have a map location yet. Try the list view or clear your filters.
            </p>
          )}
        </>
      ) : loading ? (
        <div className="grid cols-3">
          {[1, 2, 3].map((i) => <div key={i} className="skeleton" />)}
        </div>
      ) : data.items.length === 0 ? (
        <div className="empty">
          <h3>No properties match your search</h3>
          <p>Try widening your rent range or clearing some filters.</p>
          <button className="btn btn-outline" onClick={reset}>Clear filters</button>
        </div>
      ) : (
        <>
          <div className="grid cols-3">
            {data.items.map((p) => <PropertyCard key={p._id} property={p} />)}
          </div>
          {data.pages > 1 && (
            <nav className="pager" aria-label="Pagination">
              <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => goPage(page - 1)}>← Previous</button>
              <span className="muted">Page {data.page} of {data.pages}</span>
              <button className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => goPage(page + 1)}>Next →</button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
