const TONES = {
  Approved: 'ok',
  Available: 'ok',
  Confirmed: 'ok',
  Completed: 'ok',
  Contacted: 'info',
  Rescheduled: 'info',
  Pending: 'warn',
  New: 'warn',
  Unavailable: 'warn',
  Rejected: 'bad',
  Cancelled: 'bad',
  Rented: 'bad',
  Suspended: 'bad',
  Closed: '',
  Active: 'ok',
};

export default function StatusBadge({ status }) {
  return <span className={`badge ${TONES[status] || ''}`}>{status}</span>;
}
