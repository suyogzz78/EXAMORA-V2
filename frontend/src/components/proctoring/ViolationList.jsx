import Badge from '../ui/Badge.jsx';
import { SEVERITY_TONE, formatTime, violationLabel } from '../../lib/format.js';

// Timeline of violations; `extra` renders per-row context (e.g. student name in the live feed).
export default function ViolationList({ violations, extra }) {
  return (
    <ol className="divide-y divide-line">
      {violations.map((v, i) => (
        <li key={v._id || `${v.createdAt}-${i}`} className="flex items-start gap-3 py-3">
          <span
            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${{ bad: 'bg-bad', warn: 'bg-warn', neutral: 'bg-muted' }[SEVERITY_TONE[v.severity] || 'neutral']}`}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-semibold">{violationLabel(v.type)}</span>
              <Badge tone={SEVERITY_TONE[v.severity] || 'neutral'}>{v.severity}</Badge>
              {v.score ? <span className="text-xs text-muted">+{v.score} pts</span> : null}
            </div>
            {extra?.(v)}
            {v.message && <p className="mt-0.5 text-sm text-muted">{v.message}</p>}
          </div>
          <time className="shrink-0 text-xs text-muted tabular-nums" dateTime={v.createdAt}>{formatTime(v.createdAt || v.timestamp)}</time>
        </li>
      ))}
    </ol>
  );
}
