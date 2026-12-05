import { useState } from 'react';
import Icon from './Icons.jsx';

export default function Gallery({ images = [], title }) {
  const [active, setActive] = useState(0);
  if (!images.length) {
    return (
      <div className="gallery-main" style={{ display: 'grid', placeItems: 'center', color: 'var(--primary)' }}>
        <Icon name="home" size={64} />
      </div>
    );
  }
  const current = images[Math.min(active, images.length - 1)];
  return (
    <div>
      <div className="gallery-main">
        <img src={current.url} alt={`${title} — photo ${active + 1}`} />
      </div>
      {images.length > 1 && (
        <div className="thumbs">
          {images.map((img, i) => (
            <button key={img.fileId} className={i === active ? 'active' : ''} onClick={() => setActive(i)} aria-label={`Show photo ${i + 1}`}>
              <img src={img.url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
