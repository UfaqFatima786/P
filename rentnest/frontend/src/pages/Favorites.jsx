import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useFavorites } from '../context/FavoritesContext.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import Spinner from '../components/Spinner.jsx';

export default function Favorites() {
  const fav = useFavorites();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/favorites').then(setItems).catch((e) => setError(e.message));
  }, []);

  // hearts toggled on this page disappear from the list immediately
  const visible = items ? items.filter((p) => fav.ids.includes(p._id)) : null;

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1>Saved properties</h1>
          <p>Homes you&apos;ve favourited. Compare them or request a visit.</p>
        </div>
        <Link to="/properties" className="btn btn-outline">Browse more</Link>
      </div>
      {error && <div className="form-error">{error}</div>}
      {!visible && !error ? (
        <Spinner />
      ) : visible && visible.length === 0 ? (
        <div className="empty">
          <h3>No saved properties yet</h3>
          <p>Tap the heart on any listing to save it here.</p>
          <Link to="/properties" className="btn btn-primary">Find homes</Link>
        </div>
      ) : (
        <div className="grid cols-3">
          {visible?.map((p) => <PropertyCard key={p._id} property={p} />)}
        </div>
      )}
    </div>
  );
}
