import { Camera, CheckCircle2, Eye, Maximize, Mic, ScanFace, ShieldCheck } from 'lucide-react';
import Logo from '../components/ui/Logo.jsx';
import ThemeToggle from '../components/ui/ThemeToggle.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import ProctorSeal from '../components/proctoring/ProctorSeal.jsx';
import { homePath, useAuthStore } from '../store/authStore.js';

const STEPS = [
  {
    icon: ScanFace,
    title: 'Register your face once',
    body: 'Students turn their head left and right in front of the camera. This proves a live person is there, not a photo.',
  },
  {
    icon: ShieldCheck,
    title: 'Verify, then start',
    body: 'Before each exam the same short check confirms it is the registered student. The exam opens in fullscreen.',
  },
  {
    icon: Eye,
    title: 'Review what was flagged',
    body: 'Camera, microphone and browser events are scored as they happen. Instructors watch live and review flagged sessions afterwards.',
  },
];

// A static, honest preview of the exam room built from the real components.
function ExamPreview() {
  const checks = [
    { icon: ScanFace, label: 'Identity', value: 'Matched', tone: 'ok' },
    { icon: Camera, label: 'Faces in view', value: '1', tone: 'ok' },
    { icon: Mic, label: 'Audio', value: 'Quiet', tone: 'ok' },
    { icon: Maximize, label: 'Fullscreen', value: 'On', tone: 'ok' },
  ];
  return (
    <div className="panel overflow-hidden shadow-xl shadow-brand/5" aria-hidden="true">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <span className="text-sm font-semibold">Data Structures — Midterm</span>
        <span className="rounded-md bg-sunken px-2 py-1 text-sm font-bold tabular-nums">42:18</span>
      </div>
      <div className="grid sm:grid-cols-[1fr_200px]">
        <div className="space-y-4 p-5">
          <p className="text-xs font-medium text-muted">Question 4 of 20, worth 5 points</p>
          <p className="font-semibold">Which structure gives O(1) average lookup by key?</p>
          {['Binary search tree', 'Hash table', 'Linked list', 'Min-heap'].map((o, i) => (
            <div key={o} className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm ${i === 1 ? 'border-brand bg-brand/5 font-semibold' : 'border-line'}`}>
              <span className={`h-4 w-4 rounded-full border-2 ${i === 1 ? 'border-brand bg-brand' : 'border-line'}`} />
              {o}
            </div>
          ))}
        </div>
        <div className="border-t border-line bg-sunken/50 p-5 sm:border-l sm:border-t-0">
          <div className="flex justify-center">
            <ProctorSeal score={3} />
          </div>
          <ul className="mt-5 space-y-2.5">
            {checks.map(({ icon: Icon, label, value }) => (
              <li key={label} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-muted"><Icon className="h-3.5 w-3.5" />{label}</span>
                <span className="font-semibold text-ok">{value}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-2" aria-label="Account">
          <ThemeToggle />
          {user ? (
            <Button to={homePath(user)}>Open dashboard</Button>
          ) : (
            <>
              <Button to="/login" variant="ghost">Sign in</Button>
              <Button to="/register" className="hidden sm:inline-flex">Create account</Button>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-10 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:pt-16">
          <div>
            <Badge tone="ok" dot>Proctored online exams</Badge>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] sm:text-5xl">
              Hold exams online with the same integrity as the exam hall.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Examora checks who is sitting the exam, keeps it in fullscreen, and watches the camera, microphone and
              browser throughout. You get a clear record of anything that needs a second look.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button to={user ? homePath(user) : '/register'} size="lg">{user ? 'Open dashboard' : 'Create a student account'}</Button>
              {!user && <Button to="/login" size="lg" variant="secondary">Sign in</Button>}
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              {['Live identity checks', 'Fullscreen and tab monitoring', 'Audio monitoring'].map((t) => (
                <li key={t} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-ok" aria-hidden="true" />{t}</li>
              ))}
            </ul>
          </div>
          <ExamPreview />
        </section>

        <section className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
            <h2 className="text-2xl font-extrabold">How an exam runs</h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
              {STEPS.map(({ icon: Icon, title, body }, i) => (
                <li key={title} className="relative">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-brand text-sm font-extrabold text-brand">{i + 1}</span>
                    <Icon className="h-5 w-5 text-muted" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-bold">{title}</h3>
                  <p className="mt-2 text-sm text-muted">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted sm:flex-row sm:justify-between sm:px-8">
        <span>Examora</span>
        <span>Camera and microphone are only used while an exam is open.</span>
      </footer>
    </div>
  );
}
