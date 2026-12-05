import Icon from './Icons.jsx';

// Read-only stars. value can be fractional (4.5 shows 4 full + half-ish via rounding).
export function Stars({ value = 0, size = 16 }) {
  const rounded = Math.round(value);
  return (
    <span className="stars" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= rounded ? 'on' : ''}>
          <Icon name="star" size={size} strokeWidth={1.6} />
        </span>
      ))}
    </span>
  );
}

// Clickable 1-5 star input.
export function StarInput({ value, onChange }) {
  return (
    <div className="stars input" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={n <= value ? 'on' : ''}
          onClick={() => onChange(n)}
        >
          <Icon name="star" size={30} strokeWidth={1.6} />
        </button>
      ))}
    </div>
  );
}
