import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../lib/format.js';
import PropertyCard from '../components/PropertyCard.jsx';
import Icon from '../components/Icons.jsx';

const ROLES = [
  {
    key: 'tenant',
    icon: 'search',
    title: "I'm looking to rent",
    blurb: 'Find your next home with powerful filters.',
    points: ['Search by location, rent, type & bedrooms', 'Browse photo galleries', 'Send inquiries & book visits', 'Track every request in one place'],
    cta: 'Join as tenant',
  },
  {
    key: 'owner',
    icon: 'home',
    title: 'I own a property',
    blurb: 'List it, manage it, rent it out faster.',
    points: ['Publish listings with photos', 'Assign a trusted agent', 'Respond to inquiries & visits', 'Mark properties as rented'],
    cta: 'Join as owner',
  },
  {
    key: 'agent',
    icon: 'users',
    title: "I'm a property agent",
    blurb: 'Handle viewings for the listings you manage.',
    points: ['See your assigned properties', 'Manage tenant inquiries', 'Confirm or reschedule visits', 'Keep internal notes'],
    cta: 'Join as agent',
  },
];

const STEPS = [
  ['Create your account', 'Pick your role and sign up in under a minute.'],
  ['List or search', 'Owners publish photos & details; tenants filter approved homes.'],
  ['Request a visit', 'Tenants send an inquiry or choose a date and time.'],
  ['Move in', 'Agents confirm, owners mark it rented, everyone stays in sync.'],
];

export default function Landing() {
  const { user } = useAuth();
  const [featured, setFeatured] = useState([]);

  useEffect(() => {
    api
      .get('/properties?limit=3&sort=newest')
      .then((d) => setFeatured(d.items))
      .catch(() => {});
  }, []);

  return (
    <>
      {/* Hero */}
      <section className="hero">
        <div className="container">
          <div>
            <span className="eyebrow">
              <Icon name="shield" size={14} /> Verified listings · Real agents · Zero hassle
            </span>
            <h1>
              Find a home you&apos;ll love. <span className="grad-text">List one you&apos;re proud of.</span>
            </h1>
            <p className="lead">
              RentNest connects property owners, agents and tenants in one simple portal — browse approved rentals,
              request visits and manage everything from a single dashboard.
            </p>
            <div className="hero-cta">
              {user ? (
                <Link to={homeFor(user.role)} className="btn btn-primary">
                  Go to my dashboard <Icon name="arrow" />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="btn btn-primary">
                    Create free account <Icon name="arrow" />
                  </Link>
                  <Link to="/login" className="btn btn-outline">
                    Log in
                  </Link>
                </>
              )}
              <Link to="/properties" className="btn btn-ghost">
                Browse homes
              </Link>
            </div>
            <div className="hero-stats">
              <div>
                <strong>4</strong>
                <span>Roles, one portal</span>
              </div>
              <div>
                <strong>100%</strong>
                <span>Admin-approved listings</span>
              </div>
              <div>
                <strong>24/7</strong>
                <span>Visit requests online</span>
              </div>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="float-card fc1">
              <div className="ph"><Icon name="home" size={56} /></div>
              <strong>Bright 2-Bed Apartment</strong>
              <span className="muted small">Gulshan-e-Iqbal, Karachi</span>
              <div className="price">Rs. 45,000 / month</div>
            </div>
            <div className="float-card fc2">
              <div className="ph"><Icon name="home" size={56} /></div>
              <strong>Family House with Garden</strong>
              <span className="muted small">DHA Phase 6, Lahore</span>
              <div className="price">Rs. 120,000 / month</div>
            </div>
            <div className="float-card fc3">
              <div className="ph"><Icon name="calendar" size={36} /></div>
              <strong>Visit confirmed ✓</strong>
              <span className="muted small">Tomorrow · 4:00 PM</span>
            </div>
          </div>
        </div>
      </section>

      {/* Account options */}
      <section className="section alt" id="get-started">
        <div className="container">
          <div className="section-head">
            <h2>Choose how you want to use RentNest</h2>
            <p>Create an account for the role that fits you. It only takes a minute.</p>
          </div>
          <div className="grid cols-3">
            {ROLES.map((r) => (
              <div className="card role-card" key={r.key}>
                <span className="ico"><Icon name={r.icon} size={24} /></span>
                <h3>{r.title}</h3>
                <p className="muted">{r.blurb}</p>
                <ul>
                  {r.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <Link to={`/register?role=${r.key}`} className="btn btn-primary">
                  {r.cta} <Icon name="arrow" />
                </Link>
              </div>
            ))}
          </div>
          <p className="center muted" style={{ marginTop: '1.5rem' }}>
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </div>
      </section>

      {/* Featured */}
      {featured.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="page-head">
              <div>
                <h2 style={{ margin: 0 }}>Fresh on the market</h2>
                <p>Newly approved rentals you can request a visit for.</p>
              </div>
              <Link to="/properties" className="btn btn-outline">
                See all homes <Icon name="arrow" />
              </Link>
            </div>
            <div className="grid cols-3">
              {featured.map((p) => (
                <PropertyCard key={p._id} property={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How it works */}
      <section className="section alt">
        <div className="container">
          <div className="section-head">
            <h2>How it works</h2>
            <p>From first search to move-in day, in four simple steps.</p>
          </div>
          <div className="steps">
            {STEPS.map(([t, d]) => (
              <div className="step" key={t}>
                <h3>{t}</h3>
                <p className="muted" style={{ margin: 0 }}>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      {!user && (
        <section className="section">
          <div className="container">
            <div className="cta-banner">
              <h2>Ready to find your next place?</h2>
              <p>Join RentNest today — tenants search free, owners list in minutes, agents manage viewings with ease.</p>
              <div className="row" style={{ justifyContent: 'center', marginTop: '1.25rem' }}>
                <Link to="/register" className="btn btn-light">Create account</Link>
                <Link to="/login" className="btn btn-ghost-light">Log in</Link>
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
