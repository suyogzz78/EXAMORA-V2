import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, CheckCircle2, Flag, RotateCcw, Save, ShieldCheck, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Field from '../../components/ui/Field.jsx';
import Modal from '../../components/ui/Modal.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import ProctorSeal from '../../components/proctoring/ProctorSeal.jsx';
import ViolationList from '../../components/proctoring/ViolationList.jsx';
import { proctoringAPI, sessionAPI, userAPI } from '../../api/services.js';
import { errorMessage } from '../../api/client.js';
import { toast } from '../../store/toastStore.js';
import { STATUS, formatDateTime } from '../../lib/format.js';

function Stat({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 truncate font-semibold">{children}</dd>
    </div>
  );
}

export default function SessionDetails() {
  const { sessionId } = useParams();
  const [session, setSession] = useState(null);
  const [violations, setViolations] = useState([]);
  const [error, setError] = useState(null);
  const [grades, setGrades] = useState({}); // questionId -> { score, feedback }
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null); // 'flag' | 'reset'
  const [flagReason, setFlagReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, v] = await Promise.all([sessionAPI.getById(sessionId), proctoringAPI.getViolations(sessionId)]);
      const sess = s.data.session;
      setSession(sess);
      setViolations(v.data.violations || []);
      const questions = sess.exam?.questions || [];
      setGrades(
        Object.fromEntries(
          (sess.answers || []).map((a) => {
            const q = questions.find((x) => String(x._id) === String(a.questionId));
            // Suggest a score for multiple choice; the instructor can override it.
            const suggested = q?.type === 'multiple-choice' ? (a.answer === String(q.correctOption) ? q.points : 0) : '';
            return [String(a.questionId), { score: a.score ?? suggested, feedback: a.feedback || '' }];
          })
        )
      );
    } catch (err) {
      setError(errorMessage(err, 'This session could not be loaded.'));
    }
  }, [sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  const questions = session?.exam?.questions || [];
  const maxScore = useMemo(() => questions.reduce((sum, q) => sum + (q.points || 0), 0), [questions]);
  const total = Object.values(grades).reduce((sum, g) => sum + (Number(g.score) || 0), 0);

  if (error) return <p className="panel p-6 text-bad" role="alert">{error}</p>;
  if (!session) return <PageLoader />;

  const st = STATUS[session.status] || { label: session.status, tone: 'neutral' };
  const finished = Boolean(session.completedAt);
  const passMark = session.exam?.passingScore ?? 60;
  const answerFor = (qid) => session.answers?.find((a) => String(a.questionId) === String(qid));

  const saveGrades = async () => {
    const percentage = maxScore ? (total / maxScore) * 100 : 0;
    setSaving(true);
    try {
      await sessionAPI.updateGrades(sessionId, {
        answers: session.answers.map((a) => ({
          ...a,
          score: Number(grades[String(a.questionId)]?.score) || 0,
          feedback: grades[String(a.questionId)]?.feedback || '',
        })),
        score: total,
        totalPoints: maxScore,
        percentage,
        passed: percentage >= passMark,
      });
      toast('success', 'Grades saved', `${total} of ${maxScore} points (${Math.round(percentage)}%).`);
      await load();
    } catch (err) {
      toast('error', 'Could not save grades', errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const flag = async () => {
    setBusy(true);
    try {
      await proctoringAPI.flag(sessionId, flagReason.trim() || 'Flagged by instructor');
      toast('success', 'Session flagged');
      setModal(null);
      await load();
    } catch (err) {
      toast('error', 'Could not flag session', errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const resetFace = async () => {
    setBusy(true);
    try {
      await userAPI.resetFace(session.student._id);
      toast('success', 'Face registration reset', `${session.student.name} will register again at next sign-in.`);
      setModal(null);
    } catch (err) {
      toast('error', 'Could not reset face', errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        back={
          <Link to="/admin" className="mb-3 inline-flex items-center gap-1.5 rounded text-sm text-muted hover:text-ink">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Monitor
          </Link>
        }
        title={session.student?.name || 'Unknown student'}
        description={`${session.exam?.title || 'Deleted exam'}, ${session.student?.email || ''}`}
        actions={
          <>
            {session.student?._id && (
              <Button variant="secondary" icon={RotateCcw} onClick={() => setModal('reset')}>Reset face</Button>
            )}
            {session.status !== 'flagged' && (
              <Button variant="secondary" icon={Flag} onClick={() => setModal('flag')}>Flag session</Button>
            )}
          </>
        }
      />

      <div className="panel mb-8 flex flex-col gap-6 p-5 sm:flex-row sm:items-center">
        <ProctorSeal score={session.violationScore || 0} flagged={session.status === 'flagged'} />
        <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4">
          <Stat label="Status"><Badge tone={st.tone}>{st.label}</Badge></Stat>
          <Stat label="Events recorded">{violations.length}</Stat>
          <Stat label="Started">{formatDateTime(session.startedAt)}</Stat>
          <Stat label="Submitted">{finished ? formatDateTime(session.completedAt) : 'Not yet'}</Stat>
          <Stat label="Identity at last check">
            <span className={session.identityVerified ? 'text-ok' : 'text-bad'}>{session.identityVerified ? 'Matched' : 'Not matched'}</span>
          </Stat>
          <Stat label="Grade">
            {session.gradedAt ? (
              <span>{session.score}/{session.totalPoints} ({Math.round(session.percentage)}%){' '}
                <span className={session.passed ? 'text-ok' : 'text-bad'}>{session.passed ? 'Passed' : 'Not passed'}</span>
              </span>
            ) : 'Not graded'}
          </Stat>
          {session.flaggedReason && <div className="col-span-2"><Stat label="Flag reason">{session.flaggedReason}</Stat></div>}
        </dl>
      </div>

      <div className="grid gap-8 xl:grid-cols-[1fr_360px]">
        <section aria-labelledby="answers-h" className="min-w-0">
          <div className="mb-3 flex items-end justify-between gap-4">
            <h2 id="answers-h" className="text-lg font-bold">Answers</h2>
            <p className="text-sm text-muted">Pass mark {passMark}%</p>
          </div>
          {questions.length === 0 ? (
            <div className="panel"><EmptyState title="No questions">This exam has no questions.</EmptyState></div>
          ) : (
            <ol className="space-y-4">
              {questions.map((q, i) => {
                const a = answerFor(q._id);
                const qid = String(q._id);
                const mc = q.type === 'multiple-choice';
                const chosen = mc && a ? q.options?.find((o) => String(o.id) === a.answer) : null;
                const correct = mc && a?.answer === String(q.correctOption);
                return (
                  <li key={qid} className="panel p-5">
                    <div className="mb-2 flex items-center justify-between gap-3 text-sm text-muted">
                      <span>Question {i + 1}</span>
                      <span>{q.points} points</span>
                    </div>
                    <p className="whitespace-pre-line font-semibold">{q.text}</p>

                    {!a || a.answer === '' ? (
                      <p className="mt-3 rounded-lg bg-sunken p-3 text-sm text-muted">Not answered</p>
                    ) : mc ? (
                      <div className="mt-3 space-y-1.5">
                        <p className={clsx('flex items-center gap-2 rounded-lg border p-3 text-sm', correct ? 'border-ok/40 bg-ok/5' : 'border-bad/40 bg-bad/5')}>
                          {correct ? <CheckCircle2 className="h-4 w-4 text-ok" aria-hidden="true" /> : <XCircle className="h-4 w-4 text-bad" aria-hidden="true" />}
                          <span><span className="sr-only">{correct ? 'Correct: ' : 'Incorrect: '}</span>{chosen?.text || a.answer}</span>
                        </p>
                        {!correct && (
                          <p className="px-3 text-sm text-muted">Correct answer: {q.options?.find((o) => o.id === q.correctOption)?.text}</p>
                        )}
                      </div>
                    ) : (
                      <pre className={clsx('mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-sunken p-3 text-sm', q.type === 'coding' ? 'font-mono text-xs' : 'font-sans')}>
                        {a.answer}
                      </pre>
                    )}

                    {a && finished && (
                      <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-[120px_1fr]">
                        <Field
                          label={`Score (of ${q.points})`}
                          type="number"
                          min="0"
                          max={q.points}
                          value={grades[qid]?.score ?? ''}
                          onChange={(e) => setGrades({ ...grades, [qid]: { ...grades[qid], score: e.target.value } })}
                        />
                        <Field
                          label="Feedback"
                          value={grades[qid]?.feedback ?? ''}
                          placeholder="Optional, shown with the grade"
                          onChange={(e) => setGrades({ ...grades, [qid]: { ...grades[qid], feedback: e.target.value } })}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}

          {finished && session.answers?.length > 0 && (
            <div className="sticky bottom-4 mt-6 flex flex-col gap-3 rounded-xl border border-line bg-surface/95 p-4 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm">
                Total <span className="font-bold tabular-nums">{total} / {maxScore}</span>{' '}
                <span className="text-muted">({maxScore ? Math.round((total / maxScore) * 100) : 0}%)</span>
              </p>
              <Button icon={Save} loading={saving} onClick={saveGrades}>{session.gradedAt ? 'Update grades' : 'Save grades'}</Button>
            </div>
          )}
          {!finished && <p className="mt-4 text-sm text-muted">You can grade this session once the student submits it.</p>}
        </section>

        <section aria-labelledby="events-h" className="panel h-fit">
          <h2 id="events-h" className="border-b border-line px-4 py-3 font-bold">Proctoring events</h2>
          <div className="px-4">
            {violations.length === 0 ? (
              <EmptyState icon={ShieldCheck} title="Nothing recorded">No proctoring events were logged in this session.</EmptyState>
            ) : (
              <ViolationList violations={violations} />
            )}
          </div>
        </section>
      </div>

      <Modal
        open={modal === 'flag'}
        onClose={() => !busy && setModal(null)}
        title="Flag this session?"
        description="Flagged sessions are marked for review. The student is told their session is under review."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={busy}>Cancel</Button>
            <Button variant="danger" icon={Flag} loading={busy} onClick={flag}>Flag session</Button>
          </>
        }
      >
        <Field as="textarea" label="Reason" rows={3} value={flagReason} onChange={(e) => setFlagReason(e.target.value)} placeholder="What did you notice?" />
      </Modal>

      <Modal
        open={modal === 'reset'}
        onClose={() => !busy && setModal(null)}
        title={`Reset ${session.student?.name}'s face registration?`}
        description="Their saved face data is deleted. They must register their face again before starting another exam."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={busy}>Cancel</Button>
            <Button variant="danger" icon={RotateCcw} loading={busy} onClick={resetFace}>Reset face</Button>
          </>
        }
      />
    </>
  );
}
