import { Link } from 'react-router-dom';

export function LogoMark({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="none" className="stroke-brand" strokeWidth="4" />
      <circle cx="16" cy="16" r="5" className="fill-ok" />
    </svg>
  );
}

export default function Logo({ to = '/' }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2 rounded-md font-extrabold tracking-tight text-ink">
      <LogoMark />
      <span className="text-lg">Examora</span>
    </Link>
  );
}
