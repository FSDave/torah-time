import { useState } from 'react';
import { formatDayKey, formatDuration } from '../utils/format.js';

/* Single-series charts. Magnitude uses one sequential hue (gold) with
   separate light/dark steps defined as CSS tokens (--seq-0 … --seq-4). */

/** Hover/focus tooltip shared by the charts. */
function useTooltip() {
  const [tip, setTip] = useState(null);
  const bind = (content, e) => {
    const host = e.currentTarget.closest('.chart');
    const r = e.currentTarget.getBoundingClientRect();
    const h = host.getBoundingClientRect();
    setTip({ content, x: r.left - h.left + r.width / 2, y: r.top - h.top });
  };
  const props = content => ({
    onMouseEnter: e => bind(content, e),
    onFocus: e => bind(content, e),
    onMouseLeave: () => setTip(null),
    onBlur: () => setTip(null),
    tabIndex: 0,
  });
  const el = tip && (
    <div className="chart-tip" style={{ left: tip.x, top: tip.y }} role="tooltip">{tip.content}</div>
  );
  return { props, el };
}

/** Circular progress toward today's goal. */
export function ProgressRing({ value, size = 132, stroke = 12, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke="var(--gold)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset .6s ease' }}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}

/** Minutes per day for the last 7 days, with a dashed goal line. */
export function WeekChart({ days, goalMinutes }) {
  const { props, el } = useTooltip();
  const mins = days.map(d => d.seconds / 60);
  const max = Math.max(goalMinutes * 1.25, ...mins, 1);
  const goalPct = (goalMinutes / max) * 100;
  return (
    <div className="chart week-chart">
      <div className="bars" role="list">
        <div className="goal-line" style={{ bottom: `${goalPct}%` }}><span>Goal {goalMinutes}m</span></div>
        {days.map(d => {
          const m = d.seconds / 60;
          return (
            <div className="bar-col" key={d.date} role="listitem"
              aria-label={`${formatDayKey(d.date)}: ${formatDuration(d.seconds)}`}
              {...props(<><strong>{formatDayKey(d.date)}</strong><br />{formatDuration(d.seconds)}{m >= goalMinutes ? ' · goal met ✓' : ''}</>)}>
              <div className="bar" style={{ height: `${(m / max) * 100}%` }} data-met={m >= goalMinutes || undefined} />
            </div>
          );
        })}
      </div>
      <div className="bar-labels" aria-hidden="true">
        {days.map(d => <span key={d.date}>{formatDayKey(d.date, { weekday: 'narrow' })}</span>)}
      </div>
      {el}
    </div>
  );
}

/** GitHub-style calendar heatmap: one column per week, rows Sun→Sat. */
export function Heatmap({ days }) {
  const { props, el } = useTooltip();
  if (!days.length) return null;
  const firstDow = new Date(`${days[0].date}T12:00:00Z`).getUTCDay();
  const cells = [...Array(firstDow).fill(null), ...days];
  while (cells.length % 7) cells.push(null); // keep the current (partial) week the same height
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const level = s => (s === 0 ? 0 : s < 300 ? 1 : s < 900 ? 2 : s < 1800 ? 3 : 4);

  return (
    <div className="chart heatmap-wrap">
      <div className="heatmap" role="grid" aria-label="Study activity over the last six months">
        {weeks.map((w, wi) => (
          <div className="hm-week" key={wi} role="row">
            {w.map((d, di) => d
              ? <div key={d.date} role="gridcell" className="hm-cell" data-level={level(d.seconds)}
                  aria-label={`${d.date}: ${formatDuration(d.seconds)}`}
                  {...props(<><strong>{formatDayKey(d.date, { month: 'short', day: 'numeric', year: 'numeric' })}</strong><br />{d.seconds ? formatDuration(d.seconds) : 'No study'}</>)} />
              : <div key={`pad-${di}`} className="hm-cell hm-pad" aria-hidden="true" />)}
          </div>
        ))}
      </div>
      <div className="hm-legend muted" aria-hidden="true">
        Less {[0, 1, 2, 3, 4].map(l => <span key={l} className="hm-cell" data-level={l} />)} More
      </div>
      {el}
    </div>
  );
}

/** Horizontal bars, one row per item, value label at the end. */
export function HBarChart({ items, valueKey = 'seconds', format = formatDuration, label = i => i.name }) {
  const { props, el } = useTooltip();
  const max = Math.max(...items.map(i => i[valueKey]), 1);
  return (
    <div className="chart hbar-chart">
      {items.map(i => (
        <div className="hbar-row" key={label(i)}>
          <span className="hbar-label">{label(i)}</span>
          <div className="hbar-track">
            <div className="hbar" style={{ width: `${(i[valueKey] / max) * 100}%` }}
              {...props(<><strong>{label(i)}</strong><br />{format(i[valueKey])}{i.sessions != null ? ` · ${i.sessions} sessions` : ''}</>)} />
          </div>
          <span className="hbar-value">{format(i[valueKey])}</span>
        </div>
      ))}
      {el}
    </div>
  );
}

/** Simple vertical bar series (used by the admin panel). */
export function ColumnChart({ data, valueKey, labelKey, format = v => v }) {
  const { props, el } = useTooltip();
  const max = Math.max(...data.map(d => d[valueKey]), 1);
  return (
    <div className="chart column-chart">
      <div className="bars">
        {data.map(d => (
          <div className="bar-col" key={d[labelKey]} {...props(<><strong>{formatDayKey(d[labelKey], { month: 'short', day: 'numeric' })}</strong><br />{format(d[valueKey])}</>)}>
            <div className="bar" style={{ height: `${(d[valueKey] / max) * 100}%` }} />
          </div>
        ))}
      </div>
      {el}
    </div>
  );
}
