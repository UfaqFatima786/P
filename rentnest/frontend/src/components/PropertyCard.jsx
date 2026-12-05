import { Link } from 'react-router-dom';
import { money } from '../lib/format.js';
import { useFavorites } from '../context/FavoritesContext.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import StatusBadge from './StatusBadge.jsx';
import Icon from './Icons.jsx';

// Property card: image, rent, location and key details. `children` renders extra actions.
export default function PropertyCard({ property: p, showStatus = false, children }) {
  const fav = useFavorites();
  const compare = useCompare();
  const cover = p.images && p.images[0];
  const saved = fav.ids.includes(p._id);
  const comparing = compare.ids.includes(p._id);
  const canCompare = p.status === 'Approved';

  return (
    <article className="card prop-card">
      <Link to={`/properties/${p._id}`} className="prop-img" aria-label={`View ${p.title}`}>
        {cover ? (
          <img src={cover.url} alt={p.title} loading="lazy" />
        ) : (
          <span className="ph">
            <Icon name="home" size={44} />
          </span>
        )}
        <span className="tags">
          {showStatus && <StatusBadge status={p.status} />}
          {(showStatus || p.availability !== 'Available') && <StatusBadge status={p.availability} />}
        </span>
      </Link>

      <div className="card-actions">
        {fav.enabled && p.status === 'Approved' && (
          <button
            type="button"
            className={`round-btn ${saved ? 'active' : ''}`}
            onClick={() => fav.toggle(p._id)}
            aria-pressed={saved}
            aria-label={saved ? 'Remove from saved' : 'Save property'}
            title={saved ? 'Remove from saved' : 'Save property'}
          >
            <Icon name="heart" size={17} fill={saved ? 'currentColor' : 'none'} />
          </button>
        )}
        {canCompare && (
          <button
            type="button"
            className={`round-btn ${comparing ? 'active' : ''}`}
            onClick={() => compare.toggle(p._id)}
            aria-pressed={comparing}
            aria-label={comparing ? 'Remove from compare' : 'Add to compare'}
            title={comparing ? 'Remove from compare' : 'Add to compare'}
          >
            <Icon name="compare" size={17} />
          </button>
        )}
      </div>

      <div className="prop-body">
        <div className="row between" style={{ gap: '0.4rem' }}>
          <div className="rent">
            {money(p.rent)} <small>/ month</small>
          </div>
          {p.ratingCount > 0 && (
            <span className="rating-pill" title={`${p.ratingCount} review${p.ratingCount > 1 ? 's' : ''}`}>
              <Icon name="star" size={13} fill="currentColor" /> {p.ratingAvg.toFixed(1)} <small>({p.ratingCount})</small>
            </span>
          )}
        </div>
        <h3>
          <Link to={`/properties/${p._id}`}>{p.title}</Link>
        </h3>
        <div className="loc">
          <Icon name="pin" size={15} /> {p.location}
        </div>
        <div className="specs">
          <span>
            <Icon name="bed" size={15} /> {p.bedrooms} bed
          </span>
          <span>
            <Icon name="bath" size={15} /> {p.bathrooms} bath
          </span>
          <span>
            <Icon name="area" size={15} /> {p.area.toLocaleString()} sq ft
          </span>
          <span>{p.propertyType}</span>
        </div>
      </div>
      {children && <div className="prop-actions">{children}</div>}
    </article>
  );
}
