import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { useCompare } from '../context/CompareContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { Stars } from '../components/Stars.jsx';
import Spinner from '../components/Spinner.jsx';
import Icon from '../components/Icons.jsx';

export default function Compare() {
  const { ids, remove, clear } = useCompare();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const key = ids.join(',');

  useEffect(() => {
    if (!key) {
      setItems([]);
      return;
    }
    setError('');
    api
      .get(`/properties/compare?ids=${key}`)
      .then(setItems)
      .catch((e) => setError(e.message));
  }, [key]);

  if (error) return <div className="page container"><div className="form-error">{error}</div></div>;
  if (!items) return <Spinner />;

  const shown = items.filter((p) => ids.includes(p._id));

  if (shown.length === 0) {
    return (
      <div className="page container">
        <div className="empty" style={{ maxWidth: 560, margin: '2rem auto' }}>
          <Icon name="compare" size={34} />
          <h3>Nothing to compare yet</h3>
          <p>Tap the compare icon on up to 3 properties, then come back here to see them side by side.</p>
          <Link to="/properties" className="btn btn-primary">Browse homes</Link>
        </div>
      </div>
    );
  }

  const perSqft = (p) => p.rent / p.area;
  const lowestRent = Math.min(...shown.map((p) => p.rent));
  const biggest = Math.max(...shown.map((p) => p.area));
  const bestRate = Math.min(...shown.map(perSqft));
  const topRating = Math.max(...shown.map((p) => p.ratingAvg || 0));

  const Best = ({ show }) => (show && shown.length > 1 ? <span className="badge ok" style={{ marginLeft: '0.4rem' }}>Best</span> : null);

  const rows = [
    ['Monthly rent', (p) => <><strong>{money(p.rent)}</strong><Best show={p.rent === lowestRent} /></>],
    ['Location', (p) => p.location],
    ['Type', (p) => p.propertyType],
    ['Bedrooms', (p) => p.bedrooms],
    ['Bathrooms', (p) => p.bathrooms],
    ['Area', (p) => <>{p.area.toLocaleString()} sq ft<Best show={p.area === biggest} /></>],
    ['Rent per sq ft', (p) => <>{`Rs. ${perSqft(p).toFixed(1)}`}<Best show={perSqft(p) === bestRate} /></>],
    ['Rating', (p) => (p.ratingCount ? <><Stars value={p.ratingAvg} size={14} /> {p.ratingAvg.toFixed(1)} ({p.ratingCount})<Best show={p.ratingAvg === topRating} /></> : <span className="muted">No reviews yet</span>)],
    ['Availability', (p) => <StatusBadge status={p.availability} />],
    ['Amenities', (p) => (p.amenities?.length ? <div className="chips">{p.amenities.map((a) => <span className="chip" key={a}>{a}</span>)}</div> : '—')],
    ['Agent', (p) => p.assignedAgent?.name || '—'],
  ];

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1>Compare properties</h1>
          <p>Side-by-side view of up to 3 listings. “Best” marks the strongest value in each row.</p>
        </div>
        <div className="row">
          <Link to="/properties" className="btn btn-outline">Add more</Link>
          <button className="btn btn-ghost" onClick={clear}>Clear all</button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="compare-table" style={{ minWidth: 220 + shown.length * 240 }}>
          <thead>
            <tr>
              <th />
              {shown.map((p) => (
                <th key={p._id}>
                  <div className="cmp-head">
                    {p.images?.[0] && <img src={p.images[0].url} alt="" />}
                    <Link to={`/properties/${p._id}`}>{p.title}</Link>
                    <button className="btn btn-ghost btn-sm" onClick={() => remove(p._id)}>Remove</button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, render]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {shown.map((p) => <td key={p._id}>{render(p)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
