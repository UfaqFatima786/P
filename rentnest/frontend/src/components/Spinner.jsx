export default function Spinner({ small = false }) {
  return <div className={`spinner ${small ? 'sm' : ''}`} role="status" aria-label="Loading" />;
}
