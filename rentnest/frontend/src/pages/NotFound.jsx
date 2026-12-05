import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="page container">
      <div className="empty" style={{ maxWidth: 560, margin: '3rem auto' }}>
        <div className="grad-text" style={{ fontFamily: 'var(--font-display)', fontSize: '4.5rem', fontWeight: 800, lineHeight: 1 }}>404</div>
        <h2>Page not found</h2>
        <p>The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
        <Link to="/" className="btn btn-primary">Back to home</Link>
      </div>
    </div>
  );
}
