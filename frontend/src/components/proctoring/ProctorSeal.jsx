import clsx from 'clsx';
import { RING_SCALE } from '../../lib/format.js';

// The integrity seal: a ring that fills with violation points and turns red when flagged.
export default function ProctorSeal({ score = 0, flagged = false, size = 'md', label = 'Integrity score' }) {
  const fill = flagged ? 1 : Math.min(score / RING_SCALE, 1);
  const tone = flagged ? 'bad' : score >= RING_SCALE / 3 ? 'warn' : 'ok';
  const r = 42;
  const circumference = 2 * Math.PI * r;
  const dims = { sm: 'h-11 w-11 text-xs', md: 'h-24 w-24 text-2xl', lg: 'h-36 w-36 text-4xl' }[size];

  return (
    <div
      className={clsx('relative inline-flex shrink-0 items-center justify-center', dims)}
      role="img"
      aria-label={`${label}: ${score} points${flagged ? ', flagged for review' : ''}`}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" className="stroke-sunken" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - Math.max(fill, 0.02))}
          className={clsx('transition-[stroke-dashoffset] duration-700', { ok: 'stroke-ok', warn: 'stroke-warn', bad: 'stroke-bad' }[tone])}
        />
        {size !== 'sm' && (
          <circle cx="50" cy="50" r="31" fill="none" strokeWidth="1" strokeDasharray="2 4" className="stroke-line" />
        )}
      </svg>
      <span className={clsx('relative font-extrabold tabular-nums', { ok: 'text-ok', warn: 'text-warn', bad: 'text-bad' }[tone])}>
        {score}
      </span>
    </div>
  );
}
