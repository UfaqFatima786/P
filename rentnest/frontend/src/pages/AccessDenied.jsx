import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../lib/format.js';
import Icon from '../components/Icons.jsx';

export default function AccessDenied() {
  const { user } = useAuth();
  return (
    <div className="page container">
      <div className="empty" style={{ maxWidth: 560, margin: '3rem auto' }}>
        <div className="grad-text" style={{ fontFamily: 'var(--font-display)', fontSize: '4.5rem', fontWeight: 800, lineHeight: 1 }}>403</div>
        <Icon name="shield" size={34} />
        <h2 style={{ marginTop: '0.5rem' }}>Access denied</h2>
        <p>You don&apos;t have permission to open this page. If you think this is a mistake, try signing in with a different account.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Link to={user ? homeFor(user.role) : '/login'} className="btn btn-primary">
            {user ? 'Go to my dashboard' : 'Log in'}
          </Link>
          <Link to="/" className="btn btn-outline">Home</Link>
        </div>
      </div>
    </div>
  );
}
