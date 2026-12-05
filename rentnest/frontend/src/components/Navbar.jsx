import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { initials } from '../lib/format.js';
import { useCompare } from '../context/CompareContext.jsx';
import NotificationBell from './NotificationBell.jsx';
import Icon from './Icons.jsx';

const LINKS = {
  admin: [
    ['/admin', 'Dashboard', true],
    ['/admin/users', 'Users'],
    ['/admin/listings', 'Listings'],
    ['/admin/activity', 'Activity'],
  ],
  owner: [
    ['/owner/properties', 'My properties', true],
    ['/owner/properties/new', 'Add listing'],
    ['/owner/requests', 'Requests'],
    ['/properties', 'Browse'],
  ],
  agent: [
    ['/agent/properties', 'Assigned', true],
    ['/agent/inquiries', 'Inquiries'],
    ['/agent/visits', 'Visits'],
    ['/properties', 'Browse'],
  ],
  tenant: [
    ['/properties', 'Search', true],
    ['/tenant/favorites', 'Saved'],
    ['/tenant/requests', 'My requests'],
  ],
};

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="RentNest home">
      <span className="brand-mark">
        <Icon name="home" size={18} strokeWidth={2.4} />
      </span>
      RentNest
    </Link>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const compare = useCompare();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const links = user ? LINKS[user.role] : [['/properties', 'Browse homes', true]];

  return (
    <header className="navbar">
      <div className="container inner">
        <Brand />
        <nav className={`nav-links ${open ? 'open' : ''}`} aria-label="Main">
          {links.map(([to, label, end]) => (
            <NavLink key={to} to={to} end={Boolean(end)} className={({ isActive }) => (isActive ? 'active' : '')}>
              {label}
            </NavLink>
          ))}
          {compare.ids.length > 0 && (
            <NavLink to="/compare" className={({ isActive }) => (isActive ? 'active' : '')}>
              Compare ({compare.ids.length})
            </NavLink>
          )}
          {!user && (
            <>
              <NavLink to="/login">Log in</NavLink>
            </>
          )}
        </nav>
        <div className="nav-actions">
          {user && <NotificationBell />}
          <button
            className="icon-btn"
            onClick={toggle}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          {user ? (
            <>
              <Link to="/profile" className="user-chip" title="My profile">
                <span className="avatar">
                  {user.profileImageUrl ? <img src={user.profileImageUrl} alt="" /> : initials(user.name)}
                </span>
                <span className="name">{user.name.split(' ')[0]}</span>
              </Link>
              <button
                className="btn btn-outline btn-sm hide-sm"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <Link to="/register" className="btn btn-primary btn-sm hide-sm">
              Create account
            </Link>
          )}
          <button className="icon-btn menu-toggle" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>
            <Icon name={open ? 'x' : 'menu'} />
          </button>
        </div>
      </div>
    </header>
  );
}
