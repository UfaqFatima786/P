import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import PropertyCard from '../../components/PropertyCard.jsx';
import Spinner from '../../components/Spinner.jsx';

export default function AssignedProperties() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/properties/manage/list').then(setItems).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1>Assigned properties</h1>
          <p>Properties owners have asked you to manage.</p>
        </div>
        <div className="row">
          <Link to="/agent/inquiries" className="btn btn-outline">Inquiries</Link>
          <Link to="/agent/visits" className="btn btn-primary">Visit requests</Link>
        </div>
      </div>
      {error && <div className="form-error">{error}</div>}
      {!items && !error ? (
        <Spinner />
      ) : items && items.length === 0 ? (
        <div className="empty">
          <h3>No properties assigned yet</h3>
          <p>When an owner or admin assigns you to a listing, it will appear here.</p>
        </div>
      ) : (
        <div className="grid cols-3">
          {items?.map((p) => (
            <PropertyCard key={p._id} property={p} showStatus>
              <div className="small muted">Owner: <strong>{p.owner?.name}</strong>{p.owner?.phone ? ` · ${p.owner.phone}` : ''}</div>
            </PropertyCard>
          ))}
        </div>
      )}
    </div>
  );
}
