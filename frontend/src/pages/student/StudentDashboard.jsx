import { useEffect, useState } from 'react';
import { CalendarClock, ClipboardList, Clock, ScanFace } from 'lucide-react';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { examAPI, sessionAPI } from '../../api/services.js';
import { errorMessage } from '../../api/client.js';
import { useAuthStore } from '../../store/authStore.js';
import { EXAM_TYPES, STATUS, formatDateTime } from '../../lib/format.js';

const isFinished = (s) => Boolean(s.completedAt) || s.status === 'terminated' || s.status === 'completed';

export default function StudentDashboard() {
  const user = useAuthStore((s) => s.user);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([examAPI.list(), sessionAPI.list()])
      .then(([e, s]) => setData({ exams: e.data.exams, sessions: s.data.sessions }))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) return <p className="panel p-6 text-bad" role="alert">{error}</p>;
  if (!data) return <PageLoader />;

  const sessionFor = (examId) => data.sessions.find((s) => (s.exam?._id || s.exam) === examId);
  const open = data.exams.filter((exam) => {
    const s = sessionFor(exam._id);
    return !s || !isFinished(s);
  });
  const results = data.sessions.filter(isFinished);
  const faceReady = Boolean(user?.faceRegisteredAt);

  return (
    <>
      <PageHeader title={`Hello, ${user?.name?.split(' ')[0] || 'there'}`} description="Your upcoming exams and past results." />

      {!faceReady && (
        <div className="mb-8 flex flex-col gap-4 rounded-xl border border-warn/40 bg-warn/5 p-5 sm:flex-row sm:items-center">
          <ScanFace className="h-8 w-8 shrink-0 text-warn" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold">Register your face before your first exam</p>
            <p className="text-sm text-muted">It takes about 30 seconds. You'll need a working camera.</p>
          </div>
          <Button to="/student/enroll">Register face</Button>
        </div>
      )}

      <section aria-labelledby="open-exams">
        <h2 id="open-exams" className="mb-3 text-lg font-bold">Exams</h2>
        <div className="panel divide-y divide-line">
          {open.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No exams right now">
              When your instructor opens an exam, it will appear here.
            </EmptyState>
          ) : (
            open.map((exam) => {
              const session = sessionFor(exam._id);
              const notYet = exam.scheduledAt && new Date(exam.scheduledAt) > new Date();
              return (
                <div key={exam._id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{exam.title}</h3>
                      {session && <Badge tone="brand" dot>In progress</Badge>}
                    </div>
                    {exam.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{exam.description}</p>}
                    <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
                      <div className="flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden="true" /><dt className="sr-only">Duration</dt><dd>{exam.duration} min</dd></div>
                      <div className="flex items-center gap-1.5"><ClipboardList className="h-4 w-4" aria-hidden="true" /><dt className="sr-only">Format</dt><dd>{exam.questions?.length || 0} questions, {EXAM_TYPES[exam.type] || exam.type}</dd></div>
                      {exam.scheduledAt && (
                        <div className="flex items-center gap-1.5"><CalendarClock className="h-4 w-4" aria-hidden="true" /><dt className="sr-only">Opens</dt><dd>{formatDateTime(exam.scheduledAt)}</dd></div>
                      )}
                    </dl>
                  </div>
                  <Button
                    to={faceReady && !notYet ? `/student/exams/${exam._id}` : undefined}
                    disabled={!faceReady || notYet}
                    variant={session ? 'primary' : 'secondary'}
                  >
                    {session ? 'Resume exam' : notYet ? 'Not open yet' : 'Start exam'}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </section>

      <section aria-labelledby="results" className="mt-10">
        <h2 id="results" className="mb-3 text-lg font-bold">Results</h2>
        <div className="panel overflow-x-auto">
          {results.length === 0 ? (
            <EmptyState title="No submitted exams yet">Your submitted exams and grades will show up here.</EmptyState>
          ) : (
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-line text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Exam</th>
                  <th scope="col" className="px-5 py-3 font-medium">Submitted</th>
                  <th scope="col" className="px-5 py-3 font-medium">Status</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {results.map((s) => (
                  <tr key={s._id}>
                    <td className="px-5 py-3 font-medium">{s.exam?.title || 'Deleted exam'}</td>
                    <td className="px-5 py-3 text-muted">{formatDateTime(s.completedAt)}</td>
                    <td className="px-5 py-3">
                      {/* Students see "Under review" rather than the word "flagged". */}
                      <Badge tone={s.status === 'flagged' ? 'warn' : STATUS[s.status]?.tone}>
                        {s.status === 'flagged' ? 'Under review' : STATUS[s.status]?.label || s.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {s.gradedAt ? (
                        <span className="font-semibold">
                          {Math.round(s.percentage ?? 0)}%{' '}
                          <span className={s.passed ? 'text-ok' : 'text-bad'}>{s.passed ? 'Passed' : 'Not passed'}</span>
                        </span>
                      ) : (
                        <span className="text-muted">Awaiting grade</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}
