import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { AlertTriangle, Camera, CheckCircle2, ChevronLeft, ChevronRight, Maximize, Mic, Send } from 'lucide-react';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { LogoMark } from '../../components/ui/Logo.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import GuidedCapture from '../../components/proctoring/GuidedCapture.jsx';
import ProctorPanel from '../../components/proctoring/ProctorPanel.jsx';
import useWebcam from '../../hooks/useWebcam.js';
import AudioMonitor from '../../lib/AudioMonitor.js';
import { examAPI, proctoringAPI, sessionAPI } from '../../api/services.js';
import { errorMessage } from '../../api/client.js';
import { toast } from '../../store/toastStore.js';
import { formatClock, violationLabel } from '../../lib/format.js';

const VERIFY_EVERY_MS = 5000;
const AUTOSAVE_DELAY_MS = 1200;
const START_POSES = ['straight', 'left', 'right'];
const fullscreenSupported = typeof document !== 'undefined' && document.fullscreenEnabled;
const isFullscreen = () => Boolean(document.fullscreenElement);

function SetupCheck({ done, icon: Icon, title, children }) {
  return (
    <li className={clsx('flex items-start gap-3 rounded-lg border p-4', done ? 'border-ok/40 bg-ok/5' : 'border-line')}>
      {done ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-ok" aria-hidden="true" /> : <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}<span className="sr-only">{done ? ' — done' : ' — not done'}</span></p>
        {children}
      </div>
    </li>
  );
}

function QuestionBody({ question, value, onChange, onBlur }) {
  if (question.type === 'multiple-choice') {
    return (
      <fieldset>
        <legend className="sr-only">Choose one answer</legend>
        <div className="space-y-2">
          {question.options?.map((opt) => {
            const checked = value === String(opt.id);
            return (
              <label
                key={opt.id}
                className={clsx(
                  'flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-brand',
                  checked ? 'border-brand bg-brand/5 font-semibold' : 'border-line hover:bg-sunken'
                )}
              >
                <input
                  type="radio"
                  name={`q-${question._id}`}
                  value={opt.id}
                  checked={checked}
                  onChange={() => onChange(String(opt.id), true)}
                  className="h-4 w-4 accent-[rgb(var(--brand))]"
                />
                {opt.text}
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }
  const coding = question.type === 'coding';
  return (
    <div>
      {coding && question.testCases?.length > 0 && (
        <div className="mb-4 overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Example test cases</caption>
            <thead className="bg-sunken text-muted">
              <tr><th scope="col" className="px-3 py-2 font-medium">Input</th><th scope="col" className="px-3 py-2 font-medium">Expected output</th></tr>
            </thead>
            <tbody className="divide-y divide-line font-mono text-xs">
              {question.testCases.map((tc, i) => (
                <tr key={tc._id || i}><td className="whitespace-pre px-3 py-2">{tc.input}</td><td className="whitespace-pre px-3 py-2">{tc.output}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <label htmlFor={`answer-${question._id}`} className="label">{coding ? 'Your code' : 'Your answer'}</label>
      <textarea
        id={`answer-${question._id}`}
        value={value}
        onChange={(e) => onChange(e.target.value, false)}
        onBlur={onBlur}
        spellCheck={!coding}
        className={clsx('field min-h-[260px] resize-y leading-relaxed', coding && 'font-mono text-[13px]')}
        placeholder={coding ? '// Write your solution here' : 'Type your answer here'}
      />
    </div>
  );
}

export default function ExamRoom() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const cam = useWebcam();

  const [exam, setExam] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [session, setSession] = useState(null);
  const [micReady, setMicReady] = useState(false);
  const [micError, setMicError] = useState(null);
  const [fullscreen, setFullscreen] = useState(isFullscreen());

  const [answers, setAnswers] = useState({});
  const [saveState, setSaveState] = useState({}); // questionId -> saving | saved | error
  const [current, setCurrent] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [status, setStatus] = useState({});
  const [alert, setAlert] = useState(null);
  const [audioActive, setAudioActive] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const audioRef = useRef(null);
  const sessionIdRef = useRef(null);
  const timers = useRef({}); // pending autosaves by questionId
  const answersRef = useRef({});
  const finishingRef = useRef(false);
  answersRef.current = answers;

  // ---------- Load exam ----------
  useEffect(() => {
    examAPI
      .getById(examId)
      .then(({ data }) => setExam(data.exam))
      .catch((err) => setLoadError(errorMessage(err, 'This exam could not be loaded.')));
  }, [examId]);

  // ---------- Fullscreen tracking + teardown ----------
  useEffect(() => {
    const onChange = () => {
      const on = isFullscreen();
      setFullscreen(on);
      if (!on && sessionIdRef.current && !finishingRef.current) reportEvent('fullscreen_exit');
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      audioRef.current?.stop();
      Object.values(timers.current).forEach(clearTimeout);
      if (isFullscreen()) document.exitFullscreen().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyStatus = (data) =>
    setStatus((s) => ({ ...s, totalScore: data.totalScore ?? data.violationScore ?? s.totalScore, flagged: data.flagged ?? s.flagged }));

  const showAlert = (message) => {
    setAlert({ message, at: Date.now() });
  };

  const reportEvent = useCallback((type) => {
    const id = sessionIdRef.current;
    if (!id) return;
    showAlert(`${violationLabel(type)}. This has been recorded.`);
    proctoringAPI.event(id, type).then(({ data }) => applyStatus(data)).catch(() => {});
  }, []);

  // ---------- Setup actions ----------
  const enableMic = async () => {
    setMicError(null);
    const monitor = new AudioMonitor();
    monitor.on('Violation', (v) => {
      const id = sessionIdRef.current;
      if (!id || finishingRef.current) return;
      proctoringAPI
        .audioViolation(id, { type: v.type, severity: v.severity, message: v.message, level: v.level, duration: v.duration })
        .then(({ data }) => {
          applyStatus(data);
          showAlert(`${violationLabel(v.type)}. Keep the room quiet during the exam.`);
        })
        .catch(() => {}); // 429 = already reported recently
    });
    monitor.on('AudioLevel', ({ average }) => setAudioActive(average > monitor.config.speechThreshold));
    if (await monitor.start()) {
      audioRef.current = monitor;
      setMicReady(true);
    } else {
      setMicError('Microphone access was blocked. Allow it in your browser settings and try again.');
    }
  };

  const enterFullscreen = () => document.documentElement.requestFullscreen?.().catch(() => {});

  const startSession = useCallback(
    async (frames) => {
      try {
        const { data } = await sessionAPI.start(examId, frames);
        const s = data.session;
        sessionIdRef.current = s._id;
        setAnswers(Object.fromEntries((s.answers || []).map((a) => [String(a.questionId), a.answer || ''])));
        setStatus({ totalScore: s.violationScore || 0, flagged: s.status === 'flagged' });
        setSession(s);
      } catch (err) {
        throw new Error(errorMessage(err, 'We could not verify your identity. Try again.'));
      }
    },
    [examId]
  );

  // ---------- Saving answers ----------
  const saveAnswer = useCallback(async (questionId, value) => {
    clearTimeout(timers.current[questionId]);
    delete timers.current[questionId];
    setSaveState((s) => ({ ...s, [questionId]: 'saving' }));
    try {
      await sessionAPI.submitAnswer(sessionIdRef.current, questionId, value);
      setSaveState((s) => ({ ...s, [questionId]: 'saved' }));
    } catch (err) {
      setSaveState((s) => ({ ...s, [questionId]: 'error' }));
      if (err.response?.status === 409) finish(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flushSaves = () =>
    Promise.all(Object.keys(timers.current).map((qid) => saveAnswer(qid, answersRef.current[qid] ?? '')));

  const changeAnswer = (questionId, value, immediate) => {
    setAnswers((a) => ({ ...a, [questionId]: value }));
    clearTimeout(timers.current[questionId]);
    if (immediate) return saveAnswer(questionId, value);
    setSaveState((s) => ({ ...s, [questionId]: 'pending' }));
    timers.current[questionId] = setTimeout(() => saveAnswer(questionId, value), AUTOSAVE_DELAY_MS);
  };

  // ---------- Submit ----------
  const finish = useCallback(
    async (timeUp = false) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      setSubmitting(true);
      if (!timeUp) await flushSaves();
      try {
        await sessionAPI.complete(sessionIdRef.current);
        toast('success', timeUp ? 'Time is up. Your exam was submitted' : 'Exam submitted', 'Your answers have been saved.');
      } catch (err) {
        // Already submitted (e.g. auto-submitted on the server) is fine; anything else is surfaced.
        if (err.response?.status !== 404) {
          finishingRef.current = false;
          setSubmitting(false);
          toast('error', 'Submission failed', errorMessage(err));
          return;
        }
      }
      audioRef.current?.stop();
      if (isFullscreen()) await document.exitFullscreen().catch(() => {});
      navigate('/student', { replace: true });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [navigate]
  );

  // ---------- Exam-time effects ----------
  useEffect(() => {
    if (!session || !exam) return;
    const endsAt = new Date(session.startedAt).getTime() + exam.duration * 60_000;
    const tick = () => {
      const left = Math.round((endsAt - Date.now()) / 1000);
      setRemaining(left);
      if (left <= 0) finish(true);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [session, exam, finish]);

  useEffect(() => {
    if (!session) return;
    let busy = false;
    const check = async () => {
      if (busy || finishingRef.current) return;
      const frame = cam.capture();
      if (!frame) return;
      busy = true;
      try {
        const { data } = await proctoringAPI.verify(session._id, frame);
        setStatus({ faceCount: data.faceCount, identityVerified: data.identityVerified, totalScore: data.totalScore, flagged: data.flagged });
        if (data.violations?.length) showAlert(data.violations.map((v) => v.message || violationLabel(v.type)).join(' '));
      } catch {
        // Transient network errors: the next check retries.
      } finally {
        busy = false;
      }
    };
    const t = setInterval(check, VERIFY_EVERY_MS);
    check();
    return () => clearInterval(t);
    // cam.capture is stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  useEffect(() => {
    if (!session) return;
    let blurTimer;
    const onVisibility = () => document.hidden && reportEvent('tab_switch');
    // A tab switch also blurs the window; only report blur when the page stayed visible.
    const onBlur = () => {
      blurTimer = setTimeout(() => !document.hidden && !finishingRef.current && reportEvent('window_focus_lost'), 300);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      clearTimeout(blurTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [session, reportEvent]);

  useEffect(() => {
    if (!alert) return;
    const t = setTimeout(() => setAlert(null), 6000);
    return () => clearTimeout(t);
  }, [alert]);

  // ---------- Render ----------
  if (loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-bad" role="alert">{loadError}</p>
        <Button to="/student" variant="secondary">Back to my exams</Button>
      </div>
    );
  }
  if (!exam) return <PageLoader label="Loading exam" />;

  const fullscreenOk = fullscreen || !fullscreenSupported;

  if (!session) {
    const ready = cam.status === 'ready' && micReady && fullscreenOk;
    return (
      <div className="min-h-screen">
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 sm:px-8">
          <span className="flex items-center gap-2 font-bold"><LogoMark className="h-6 w-6" />{exam.title}</span>
          <Button to="/student" variant="ghost" size="sm">Leave</Button>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
          <h1 className="text-2xl font-extrabold">Before you begin</h1>
          <p className="mt-1 text-muted">
            {exam.duration} minutes, {exam.questions?.length || 0} questions. The timer starts once your identity is confirmed.
          </p>

          <div className="mt-8 grid gap-8 lg:grid-cols-[320px_1fr]">
            <div className="space-y-6">
              <ol className="space-y-3" aria-label="Setup checklist">
                <SetupCheck done={cam.status === 'ready'} icon={Camera} title="Camera">
                  {cam.status === 'error' ? <p className="mt-1 text-sm text-bad">{cam.error}</p> : <p className="mt-1 text-sm text-muted">{cam.status === 'ready' ? 'Connected.' : 'Waiting for permission…'}</p>}
                </SetupCheck>
                <SetupCheck done={micReady} icon={Mic} title="Microphone">
                  {micReady ? <p className="mt-1 text-sm text-muted">Listening for sound in the room.</p> : (
                    <>
                      {micError && <p className="mt-1 text-sm text-bad">{micError}</p>}
                      <Button size="sm" variant="secondary" className="mt-2" onClick={enableMic}>Allow microphone</Button>
                    </>
                  )}
                </SetupCheck>
                <SetupCheck done={fullscreenOk} icon={Maximize} title="Fullscreen">
                  {fullscreenOk ? (
                    <p className="mt-1 text-sm text-muted">{fullscreenSupported ? 'On. Leaving fullscreen is recorded.' : 'Not supported on this device.'}</p>
                  ) : (
                    <Button size="sm" variant="secondary" className="mt-2" onClick={enterFullscreen}>Enter fullscreen</Button>
                  )}
                </SetupCheck>
              </ol>

              {(exam.generalInstructions || exam.proctoringRules?.length > 0) && (
                <div className="panel p-5 text-sm">
                  <h2 className="font-bold">Exam rules</h2>
                  {exam.generalInstructions && <p className="mt-2 whitespace-pre-line text-muted">{exam.generalInstructions}</p>}
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
                    {exam.proctoringRules?.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                </div>
              )}
            </div>

            <section aria-labelledby="verify-heading">
              <h2 id="verify-heading" className="mb-3 font-bold">Confirm it's you</h2>
              {ready ? (
                <GuidedCapture cam={cam} poses={START_POSES} onComplete={startSession} submitLabel="Checking your identity" />
              ) : (
                <div className="flex aspect-[4/3] max-w-xl items-center justify-center rounded-xl border border-dashed border-line bg-sunken p-6 text-center text-sm text-muted">
                  Finish the checklist to unlock the identity check.
                </div>
              )}
            </section>
          </div>
        </main>
      </div>
    );
  }

  const questions = exam.questions || [];
  const question = questions[current];
  const qid = question && String(question._id);
  const answeredCount = questions.filter((q) => (answers[q._id] ?? '') !== '').length;
  const lowTime = remaining !== null && remaining <= 300;
  const save = saveState[qid];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3 sm:px-6">
        <span className="flex min-w-0 items-center gap-2 font-bold">
          <LogoMark className="h-6 w-6 shrink-0" />
          <span className="truncate">{exam.title}</span>
        </span>
        <div className="flex items-center gap-3">
          <span
            className={clsx('rounded-lg px-3 py-1.5 text-lg font-extrabold tabular-nums', lowTime ? 'bg-bad/10 text-bad' : 'bg-sunken')}
            role="timer"
            aria-label={`Time remaining ${formatClock(remaining ?? 0)}`}
          >
            {formatClock(remaining ?? 0)}
          </span>
          <Button icon={Send} onClick={() => setConfirmOpen(true)} disabled={submitting}>Submit</Button>
        </div>
      </header>

      {status.flagged && (
        <div className="border-b border-warn/40 bg-warn/10 px-4 py-2 text-center text-sm font-medium text-warn sm:px-6" role="status">
          This session has been flagged for your instructor to review. You can keep working.
        </div>
      )}
      <div aria-live="assertive" className="sr-only">{alert?.message}</div>
      {alert && (
        <div className="fixed inset-x-4 top-20 z-30 mx-auto flex max-w-lg items-start gap-3 rounded-xl border border-bad/30 bg-surface p-4 shadow-lg" aria-hidden="true">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-bad" />
          <p className="text-sm font-medium">{alert.message}</p>
        </div>
      )}

      {fullscreenSupported && !fullscreen && !submitting && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-page/95 p-6" role="alertdialog" aria-labelledby="fs-title" aria-describedby="fs-body">
          <div className="max-w-sm text-center">
            <Maximize className="mx-auto h-10 w-10 text-bad" aria-hidden="true" />
            <h2 id="fs-title" className="mt-4 text-xl font-extrabold">You left fullscreen</h2>
            <p id="fs-body" className="mt-2 text-muted">This was recorded. Return to fullscreen to continue your exam. The timer keeps running.</p>
            <Button size="lg" className="mt-6" onClick={enterFullscreen} autoFocus>Return to fullscreen</Button>
          </div>
        </div>
      )}

      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_280px]">
        <main className="min-w-0">
          <nav aria-label="Questions" className="mb-6 flex flex-wrap gap-2">
            {questions.map((q, i) => {
              const answered = (answers[q._id] ?? '') !== '';
              return (
                <button
                  key={q._id}
                  onClick={() => setCurrent(i)}
                  aria-current={i === current ? 'step' : undefined}
                  aria-label={`Question ${i + 1}${answered ? ', answered' : ''}`}
                  className={clsx(
                    'h-9 w-9 rounded-lg border text-sm font-semibold tabular-nums transition-colors',
                    i === current ? 'border-brand bg-brand text-brand-ink' : answered ? 'border-ok/40 bg-ok/10 text-ok' : 'border-line bg-surface hover:bg-sunken'
                  )}
                >
                  {i + 1}
                </button>
              );
            })}
          </nav>

          {question ? (
            <article className="panel p-5 sm:p-8" aria-labelledby="question-title">
              <div className="mb-4 flex items-center justify-between gap-4 text-sm text-muted">
                <span>Question {current + 1} of {questions.length}</span>
                <span>{question.points} {question.points === 1 ? 'point' : 'points'}</span>
              </div>
              <h2 id="question-title" className="mb-6 whitespace-pre-line text-lg font-semibold leading-relaxed">{question.text}</h2>
              <QuestionBody
                question={question}
                value={answers[qid] ?? ''}
                onChange={(v, immediate) => changeAnswer(qid, v, immediate)}
                onBlur={() => timers.current[qid] && saveAnswer(qid, answersRef.current[qid] ?? '')}
              />
              <div className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-5">
                <Button variant="secondary" icon={ChevronLeft} onClick={() => setCurrent((c) => c - 1)} disabled={current === 0}>Previous</Button>
                <span className="text-xs text-muted" aria-live="polite">
                  {save === 'saving' || save === 'pending' ? 'Saving…' : save === 'saved' ? 'Saved' : save === 'error' ? <span className="text-bad">Not saved. Check your connection.</span> : ''}
                </span>
                {current < questions.length - 1 ? (
                  <Button variant="secondary" onClick={() => setCurrent((c) => c + 1)}>
                    Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button icon={Send} onClick={() => setConfirmOpen(true)}>Submit</Button>
                )}
              </div>
            </article>
          ) : (
            <p className="panel p-6 text-muted">This exam has no questions.</p>
          )}
        </main>

        <div className="order-first lg:order-none">
          <div className="lg:sticky lg:top-24">
            <ProctorPanel cam={cam} status={status} audioActive={audioActive} fullscreen={fullscreenOk} />
          </div>
        </div>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => !submitting && setConfirmOpen(false)}
        title="Submit your exam?"
        description={
          answeredCount < questions.length
            ? `You have answered ${answeredCount} of ${questions.length} questions. You can't change your answers after submitting.`
            : "You've answered every question. You can't change your answers after submitting."
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={submitting}>Keep working</Button>
            <Button icon={Send} loading={submitting} onClick={() => finish(false)}>Submit exam</Button>
          </>
        }
      />
    </div>
  );
}
