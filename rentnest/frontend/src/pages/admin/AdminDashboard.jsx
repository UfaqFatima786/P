import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { money, fmtCreated } from '../../lib/format.js';
import Spinner from '../../components/Spinner.jsx';
import { DonutChart, ColumnChart } from '../../components/Charts.jsx';
import Icon from '../../components/Icons.jsx';

function Stat({ icon, num, label, to }) {
  const body = (
    <div className="card stat">
      <span className="ico"><Icon name={icon} size={20} /></span>
      <span className="num">{num}</span>
      <span className="label">{label}</span>
    </div>
  );
  return to ? <Link to={to} style={{ textDecoration: 'none', color: 'inherit' }}>{body}</Link> : body;
}

function Bars({ title, data, order }) {
  const keys = order || Object.keys(data);
  const max = Math.max(1, ...keys.map((k) => data[k] || 0));
  return (
    <div className="card">
      <h3>{title}</h3>
      {keys.map((k) => (
        <div className="bar-row" key={k}>
          <span>{k}</span>
          <div className="bar"><span style={{ width: `${((data[k] || 0) / max) * 100}%` }} /></div>
          <strong>{data[k] || 0}</strong>
        </div>
      ))}
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/stats').then(setStats).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="page container"><div className="form-error">{error}</div></div>;
  if (!stats) return <Spinner />;
  const t = stats.totals;

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1>Admin dashboard</h1>
          <p>A live snapshot of users, listings and activity.</p>
        </div>
        <Link to="/admin/listings" className="btn btn-primary">
          Review listings{t.pendingApprovals > 0 && ` (${t.pendingApprovals})`}
        </Link>
      </div>

      <div className="grid cols-4">
        <Stat icon="users" num={t.users} label="Total users" to="/admin/users" />
        <Stat icon="home" num={t.properties} label="Listings" to="/admin/listings" />
        <Stat icon="shield" num={t.pendingApprovals} label="Pending approvals" to="/admin/listings" />
        <Stat icon="chat" num={t.inquiries} label="Inquiries" to="/admin/activity" />
        <Stat icon="calendar" num={t.visits} label="Visit requests" to="/admin/activity" />
        <Stat icon="key" num={t.suspendedUsers} label="Suspended accounts" to="/admin/users" />
      </div>

      <div className="grid cols-3 charts-row" style={{ marginTop: '1.5rem' }}>
        <DonutChart
          title="Users by role"
          data={['admin', 'owner', 'agent', 'tenant'].map((k) => ({ label: k, value: stats.usersByRole[k] || 0 }))}
        />
        <DonutChart
          title="Listing status"
          data={['Pending', 'Approved', 'Rejected'].map((k) => ({ label: k, value: stats.propsByStatus[k] || 0 }))}
        />
        <ColumnChart
          title="Last 6 months"
          labels={stats.monthly.labels}
          series={[
            { name: 'New users', values: stats.monthly.users },
            { name: 'Listings', values: stats.monthly.properties },
            { name: 'Visit requests', values: stats.monthly.visits },
          ]}
        />
      </div>

      <div className="grid cols-3" style={{ marginTop: '1.5rem' }}>
        <Bars title="Availability" data={stats.propsByAvailability} order={['Available', 'Rented', 'Unavailable']} />
        <Bars title="Inquiries" data={stats.inquiriesByStatus} order={['New', 'Contacted', 'Closed']} />
        <Bars title="Visit requests" data={stats.visitsByStatus} order={['Pending', 'Confirmed', 'Rescheduled', 'Rejected', 'Cancelled', 'Completed']} />
      </div>

      <div className="card" style={{ marginTop: '1.5rem' }}>
        <div className="row between">
          <h3 style={{ margin: 0 }}>Waiting for approval</h3>
          <Link to="/admin/listings">View all →</Link>
        </div>
        {stats.pendingListings.length === 0 ? (
          <p className="muted" style={{ marginBottom: 0 }}>All caught up — no listings are waiting.</p>
        ) : (
          <div className="table-wrap" style={{ marginTop: '1rem' }}>
            <table>
              <thead><tr><th>Listing</th><th>Owner</th><th>Rent</th><th>Submitted</th></tr></thead>
              <tbody>
                {stats.pendingListings.map((p) => (
                  <tr key={p._id}>
                    <td><Link to={`/properties/${p._id}`}>{p.title}</Link><div className="muted small">{p.location}</div></td>
                    <td>{p.owner?.name}</td>
                    <td>{money(p.rent)}</td>
                    <td>{fmtCreated(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
