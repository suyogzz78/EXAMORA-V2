import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { ArrowDown, ArrowLeft, ArrowRight, Camera, CheckCircle2, RotateCcw, ScanFace } from 'lucide-react';
import Button from '../ui/Button.jsx';
import Spinner from '../ui/Spinner.jsx';

export const POSES = {
  straight: { label: 'Look straight at the camera', icon: ScanFace },
  left: { label: 'Turn your head to your left', icon: ArrowLeft },
  right: { label: 'Turn your head to your right', icon: ArrowRight },
  tilt: { label: 'Tilt your chin down slightly', icon: ArrowDown },
};

const COUNTDOWN = 3;

/**
 * Walks the person through head poses and captures one frame per pose.
 * onComplete(frames) may throw; its message is shown and the person can retry.
 */
export default function GuidedCapture({ cam, poses, onComplete, submitLabel = 'Verifying your identity' }) {
  const [phase, setPhase] = useState('idle'); // idle | capturing | submitting | error | done
  const [step, setStep] = useState(0);
  const [count, setCount] = useState(COUNTDOWN);
  const [error, setError] = useState(null);
  const frames = useRef([]);
  // Parent props change identity every render; read them through refs so the effect only reacts to the countdown.
  const latest = useRef({ cam, onComplete });
  latest.current = { cam, onComplete };

  useEffect(() => {
    if (phase !== 'capturing') return;
    if (count > 0) {
      const t = setTimeout(() => setCount((c) => c - 1), 1000);
      return () => clearTimeout(t);
    }
    const { cam, onComplete } = latest.current;
    const frame = cam.capture();
    if (!frame) {
      setError('The camera image is not ready yet. Try again.');
      setPhase('error');
      return;
    }
    frames.current.push(frame);
    if (step + 1 < poses.length) {
      setStep(step + 1);
      setCount(COUNTDOWN);
      return;
    }
    setPhase('submitting');
    Promise.resolve(onComplete(frames.current))
      .then(() => setPhase('done'))
      .catch((err) => {
        setError(err?.message || 'Verification failed. Try again.');
        setPhase('error');
      });
  }, [phase, count, step, poses.length]);

  const start = () => {
    frames.current = [];
    setError(null);
    setStep(0);
    setCount(COUNTDOWN);
    setPhase('capturing');
  };

  const pose = POSES[poses[step]];
  const PoseIcon = pose.icon;
  const camReady = cam.status === 'ready';

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-sunken">
        <video ref={cam.attach} autoPlay playsInline muted className="h-full w-full scale-x-[-1] object-cover" />
        {/* Oval guide keeps the face centred and at a usable size. */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <div
            className={clsx(
              'h-[70%] w-[42%] rounded-[50%] border-[3px] border-dashed transition-colors',
              phase === 'capturing' ? 'border-brand' : phase === 'done' ? 'border-ok' : 'border-white/70'
            )}
          />
        </div>
        {cam.status === 'starting' && (
          <div className="absolute inset-0 flex items-center justify-center text-brand">
            <Spinner label="Starting camera" />
          </div>
        )}
        {cam.status === 'error' && (
          <div className="absolute inset-0 flex items-center justify-center bg-surface p-6 text-center text-sm text-bad" role="alert">
            {cam.error}
          </div>
        )}
        {phase === 'capturing' && (
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-ink/75 px-4 py-3 text-page">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <PoseIcon className="h-5 w-5" aria-hidden="true" /> {pose.label}
            </span>
            <span className="text-2xl font-extrabold tabular-nums" aria-hidden="true">{count || '•'}</span>
          </div>
        )}
      </div>

      <div className="flex flex-col">
        <ol className="space-y-2" aria-label="Capture steps">
          {poses.map((p, i) => {
            const done = phase === 'done' || (phase !== 'idle' && phase !== 'error' && i < step) || (phase === 'submitting');
            const current = phase === 'capturing' && i === step;
            const Icon = POSES[p].icon;
            return (
              <li
                key={`${p}-${i}`}
                aria-current={current ? 'step' : undefined}
                className={clsx(
                  'flex items-center gap-3 rounded-lg border px-3 py-2 text-sm',
                  current ? 'border-brand bg-brand/5 font-semibold' : 'border-line',
                  done && 'text-muted'
                )}
              >
                {done ? <CheckCircle2 className="h-4 w-4 text-ok" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
                {POSES[p].label}
              </li>
            );
          })}
        </ol>

        <p className="sr-only" aria-live="assertive">
          {phase === 'capturing' ? `${pose.label}. ${count ? `Capturing in ${count}` : 'Captured'}` : ''}
        </p>

        <div className="mt-auto pt-5">
          {error && (
            <p className="mb-3 rounded-lg bg-bad/10 p-3 text-sm text-bad" role="alert">{error}</p>
          )}
          {phase === 'submitting' ? (
            <div className="text-brand"><Spinner label={submitLabel} /></div>
          ) : phase === 'done' ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-ok"><CheckCircle2 className="h-5 w-5" /> Verified</p>
          ) : (
            <Button
              size="lg"
              className="w-full"
              icon={phase === 'error' ? RotateCcw : Camera}
              onClick={start}
              disabled={!camReady || phase === 'capturing'}
            >
              {phase === 'error' ? 'Try again' : phase === 'capturing' ? 'Hold still…' : 'Start'}
            </Button>
          )}
          <p className="mt-3 text-xs text-muted">Sit in good light, remove hats or sunglasses, and keep only your face in view.</p>
        </div>
      </div>
    </div>
  );
}
