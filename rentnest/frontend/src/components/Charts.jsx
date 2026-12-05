// Small dependency-free SVG charts that follow the red / orange / pink theme.
const PALETTE = ['#e11d48', '#f97316', '#ec4899', '#fb7185', '#fdba74', '#f9a8d4'];

export function DonutChart({ data, title }) {
  const items = data.filter((d) => d.value > 0);
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="card">
      <h3>{title}</h3>
      <div className="donut-wrap">
        <svg viewBox="0 0 140 140" width="150" height="150" role="img" aria-label={title}>
          <circle cx="70" cy="70" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="22" />
          {total > 0 &&
            items.map((d, i) => {
              const len = (d.value / total) * C;
              const el = (
                <circle
                  key={d.label}
                  cx="70"
                  cy="70"
                  r={R}
                  fill="none"
                  stroke={PALETTE[data.indexOf(d) % PALETTE.length]}
                  strokeWidth="22"
                  strokeDasharray={`${len} ${C - len}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 70 70)"
                />
              );
              offset += len;
              return el;
            })}
          <text x="70" y="68" textAnchor="middle" fontSize="24" fontWeight="800" fill="var(--text)" fontFamily="var(--font-display)">
            {total}
          </text>
          <text x="70" y="86" textAnchor="middle" fontSize="10" fill="var(--muted)">
            total
          </text>
        </svg>
        <ul className="legend">
          {data.map((d, i) => (
            <li key={d.label}>
              <i style={{ background: PALETTE[i % PALETTE.length] }} />
              <span>{d.label}</span>
              <strong>{d.value}</strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// Grouped vertical columns: labels on the x axis, one bar per series.
export function ColumnChart({ title, labels, series }) {
  const W = 420;
  const H = 210;
  const pad = { l: 30, r: 8, t: 10, b: 26 };
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const niceMax = Math.ceil(max / 4) * 4 || 4;
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const groupW = innerW / labels.length;
  const barW = Math.min(18, (groupW - 8) / series.length);

  return (
    <div className="card">
      <h3>{title}</h3>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={title}>
        {[0, 1, 2, 3, 4].map((i) => {
          const y = pad.t + (innerH / 4) * i;
          return (
            <g key={i}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="var(--border)" strokeWidth="1" />
              <text x={pad.l - 6} y={y + 3} textAnchor="end" fontSize="9" fill="var(--muted)">
                {Math.round(niceMax - (niceMax / 4) * i)}
              </text>
            </g>
          );
        })}
        {labels.map((label, gi) => {
          const gx = pad.l + groupW * gi + (groupW - barW * series.length) / 2;
          return (
            <g key={label + gi}>
              {series.map((s, si) => {
                const h = (s.values[gi] / niceMax) * innerH;
                return (
                  <rect
                    key={s.name}
                    x={gx + si * barW}
                    y={pad.t + innerH - h}
                    width={barW - 2}
                    height={Math.max(h, 0)}
                    rx="3"
                    fill={PALETTE[si % PALETTE.length]}
                  >
                    <title>{`${s.name}: ${s.values[gi]} (${label})`}</title>
                  </rect>
                );
              })}
              <text x={pad.l + groupW * gi + groupW / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--muted)">
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="legend row-legend">
        {series.map((s, i) => (
          <li key={s.name}>
            <i style={{ background: PALETTE[i % PALETTE.length] }} />
            <span>{s.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
