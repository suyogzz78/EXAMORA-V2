import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Activity, Plus, Radio, Search } from 'lucide-react';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import ProctorSeal from '../../components/proctoring/ProctorSeal.jsx';
import ViolationList from '../../components/proctoring/ViolationList.jsx';
import { sessionAPI } from '../../api/services.js';
import { errorMessage } from '../../api/client.js';
import { connectSocket } from '../../api/socket.js';
import { STATUS, formatDateTime } from '../../lib/format.js';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'flagged', label: 'Flagged' },
  { key: 'completed', label: 'Submitted' },
];

const FEED_LIMIT = 50;

export default function AdminDashboard() {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState(null);
  const [feed, setFeed] = useState([]);
  const [connected, setConnected] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const load = useCallback(
    () =>
      sessionAPI
        .list()
        .then(({ data }) => setSessions(data.sessions))
        .catch((err) => setError(errorMessage(err))),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const socket = connectSocket();
    const patch = (id, update) =>
      setSessions((list) => {
        if (!list) return list;
        if (!list.some((s) => s._id === id)) {
          load(); // a session we haven't seen yet: refresh the table
          return list;
        }
        return list.map((s) => (s._id === id ? { ...s, ...update(s) } : s));
      });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('violation', (v) => {
      setFeed((f) => [v, ...f].slice(0, FEED_LIMIT));
      patch(v.sessionId, (s) => ({
        violationScore: v.violationScore,
        status: v.status,
        violationCount: (s.violationCount || 0) + 1,
      }));
    });
    socket.on('session:status', ({ sessionId, status, violationScore }) => {
      patch(sessionId, () => ({ status, ...(violationScore !== undefined && { violationScore }) }));
    });
    return () => socket.disconnect();
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: 0, in_progress: 0, flagged: 0, completed: 0 };
    sessions?.forEach((s) => {
      c.all++;
      if (c[s.status] !== undefined) c[s.status]++;
    });
    return c;
  }, [sessions]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (sessions || []).filter(
      (s) =>
        (filter === 'all' || s.status === filter) &&
        (!q || [s.student?.name, s.student?.email, s.exam?.title].some((v) => v?.toLowerCase().includes(q)))
    );
  }, [sessions, filter, query]);

  if (error) return <p className="panel p-6 text-bad" role="alert">{error}</p>;
  if (!sessions) return <PageLoader />;

  return (
    <>
      <PageHeader
        title="Monitor"
        description="Every exam session, updated live as students work."
        actions={<Button to="/admin/exams/new" icon={Plus}>New exam</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <section aria-labelledby="sessions-heading" className="min-w-0">
          <h2 id="sessions-heading" className="sr-only">Sessions</h2>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div role="tablist" aria-label="Filter sessions by status" className="inline-flex rounded-lg border border-line bg-surface p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  role="tab"
                  aria-selected={filter === f.key}
                  onClick={() => setFilter(f.key)}
                  className={clsx(
                    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    filter === f.key ? 'bg-brand text-brand-ink' : 'text-muted hover:text-ink'
                  )}
                >
                  {f.label} <span className="tabular-nums opacity-75">{counts[f.key]}</span>
                </button>
              ))}
            </div>
            <label className="relative block sm:w-64">
              <span className="sr-only">Search sessions</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input className="field pl-9" placeholder="Search student or exam" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>

          <div className="panel overflow-x-auto">
            {visible.length === 0 ? (
              <EmptyState icon={Activity} title={sessions.length ? 'No sessions match' : 'No sessions yet'}>
                {sessions.length ? 'Try a different filter or search.' : 'Sessions appear here as soon as a student starts an exam.'}
              </EmptyState>
            ) : (
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-line text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Student</th>
                    <th scope="col" className="px-4 py-3 font-medium">Exam</th>
                    <th scope="col" className="px-4 py-3 font-medium">Status</th>
                    <th scope="col" className="px-4 py-3 font-medium">Integrity</th>
                    <th scope="col" className="px-4 py-3 font-medium">Started</th>
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map((s) => {
                    const st = STATUS[s.status] || { label: s.status, tone: 'neutral' };
                    return (
                      <tr key={s._id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{s.student?.name || 'Unknown student'}</p>
                          <p className="text-xs text-muted">{s.student?.email}</p>
                        </td>
                        <td className="px-4 py-3">{s.exam?.title || 'Deleted exam'}</td>
                        <td className="px-4 py-3"><Badge tone={st.tone} dot={s.status === 'in_progress'}>{st.label}</Badge></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <ProctorSeal score={s.violationScore || 0} flagged={s.status === 'flagged'} size="sm" />
                            {s.violationCount !== undefined && <span className="text-xs text-muted">{s.violationCount} events</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted">{formatDateTime(s.startedAt)}</td>
                        <td className="px-4 py-3 text-right">
                          <Link to={`/admin/sessions/${s._id}`} className="rounded font-semibold text-brand hover:underline">
                            Review<span className="sr-only"> session of {s.student?.name}</span>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section aria-labelledby="feed-heading" className="panel flex max-h-[720px] flex-col">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 id="feed-heading" className="font-bold">Live activity</h2>
            <span className={clsx('inline-flex items-center gap-1.5 text-xs font-semibold', connected ? 'text-ok' : 'text-muted')}>
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              {connected ? 'Live' : 'Reconnecting…'}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto px-4" aria-live="polite" aria-relevant="additions">
            {feed.length === 0 ? (
              <EmptyState title="Quiet so far">New violations from any exam appear here the moment they happen.</EmptyState>
            ) : (
              <ViolationList
                violations={feed}
                extra={(v) => (
                  <Link to={`/admin/sessions/${v.sessionId}`} className="block truncate text-xs text-brand hover:underline">
                    {v.studentName} in {v.examTitle}
                  </Link>
                )}
              />
            )}
          </div>
        </section>
      </div>
    </>
  );
}
