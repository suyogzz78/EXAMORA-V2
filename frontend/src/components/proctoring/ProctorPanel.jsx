import clsx from 'clsx';
import { Maximize, Mic, ScanFace, Users } from 'lucide-react';
import ProctorSeal from './ProctorSeal.jsx';

function Row({ icon: Icon, label, value, tone }) {
  return (
    <li className="flex items-center justify-between gap-3 text-sm">
      <span className="flex items-center gap-2 text-muted"><Icon className="h-4 w-4" aria-hidden="true" />{label}</span>
      <span className={clsx('font-semibold', { ok: 'text-ok', warn: 'text-warn', bad: 'text-bad', neutral: 'text-muted' }[tone])}>{value}</span>
    </li>
  );
}

// Compact live status shown beside the questions during an exam.
export default function ProctorPanel({ cam, status, audioActive, fullscreen }) {
  const { identityVerified, faceCount, totalScore = 0, flagged } = status;
  const checked = faceCount !== undefined;
  return (
    <aside aria-label="Proctoring status" className="panel overflow-hidden">
      <div className="relative aspect-[4/3] bg-sunken">
        <video ref={cam.attach} autoPlay playsInline muted className="h-full w-full scale-x-[-1] object-cover" aria-label="Your camera preview" />
        <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-ink/70 px-2 py-0.5 text-[11px] font-semibold text-page">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-bad" aria-hidden="true" /> Camera on
        </span>
      </div>
      <div className="flex items-center gap-4 p-4">
        <ProctorSeal score={totalScore} flagged={flagged} size="sm" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{flagged ? 'Flagged for review' : totalScore ? 'Some activity noted' : 'All clear'}</p>
          <p className="text-xs text-muted">Integrity points: {totalScore}</p>
        </div>
      </div>
      <ul className="space-y-2.5 border-t border-line p-4">
        <Row
          icon={ScanFace}
          label="Identity"
          value={!checked ? 'Checking' : identityVerified ? 'Matched' : 'Not matched'}
          tone={!checked ? 'neutral' : identityVerified ? 'ok' : 'bad'}
        />
        <Row
          icon={Users}
          label="Faces in view"
          value={checked ? String(faceCount) : '—'}
          tone={!checked ? 'neutral' : faceCount === 1 ? 'ok' : 'bad'}
        />
        <Row icon={Mic} label="Microphone" value={audioActive ? 'Sound detected' : 'Listening'} tone={audioActive ? 'warn' : 'ok'} />
        <Row icon={Maximize} label="Fullscreen" value={fullscreen ? 'On' : 'Off'} tone={fullscreen ? 'ok' : 'bad'} />
      </ul>
    </aside>
  );
}
