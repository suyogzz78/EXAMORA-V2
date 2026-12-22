import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { examAPI } from '../../api/services.js';
import { errorMessage } from '../../api/client.js';
import { toast } from '../../store/toastStore.js';
import { EXAM_STATUS, EXAM_TYPES, formatDateTime } from '../../lib/format.js';

export default function ExamList() {
  const [exams, setExams] = useState(null);
  const [error, setError] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    examAPI
      .list()
      .then(({ data }) => setExams(data.exams))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await examAPI.remove(toDelete._id);
      setExams((list) => list.filter((e) => e._id !== toDelete._id));
      toast('success', 'Exam deleted', toDelete.title);
      setToDelete(null);
    } catch (err) {
      toast('error', 'Could not delete exam', errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  if (error) return <p className="panel p-6 text-bad" role="alert">{error}</p>;
  if (!exams) return <PageLoader />;

  return (
    <>
      <PageHeader title="Exams" description="Create, schedule and edit the exams your students take." actions={<Button to="/admin/exams/new" icon={Plus}>New exam</Button>} />

      <div className="panel overflow-x-auto">
        {exams.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No exams yet" action={<Button to="/admin/exams/new" icon={Plus}>Create your first exam</Button>}>
            An exam needs a title, a duration and at least one question.
          </EmptyState>
        ) : (
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Exam</th>
                <th scope="col" className="px-4 py-3 font-medium">Format</th>
                <th scope="col" className="px-4 py-3 font-medium">Duration</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Opens</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {exams.map((exam) => {
                const st = EXAM_STATUS[exam.status] || { label: exam.status, tone: 'neutral' };
                return (
                  <tr key={exam._id}>
                    <td className="px-4 py-3">
                      <Link to={`/admin/exams/${exam._id}/edit`} className="font-semibold hover:text-brand hover:underline">{exam.title}</Link>
                      {exam.description && <p className="line-clamp-1 max-w-xs text-xs text-muted">{exam.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-muted">{exam.questions?.length || 0} {EXAM_TYPES[exam.type]?.toLowerCase() || exam.type} questions, {exam.totalPoints} pts</td>
                    <td className="px-4 py-3 text-muted">{exam.duration} min</td>
                    <td className="px-4 py-3"><Badge tone={st.tone}>{st.label}</Badge></td>
                    <td className="px-4 py-3 text-muted">{exam.scheduledAt ? formatDateTime(exam.scheduledAt) : 'Any time'}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button to={`/admin/exams/${exam._id}/edit`} variant="ghost" size="sm" icon={Pencil} aria-label={`Edit ${exam.title}`}>Edit</Button>
                        <Button variant="ghost" size="sm" icon={Trash2} className="text-bad" onClick={() => setToDelete(exam)} aria-label={`Delete ${exam.title}`}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Modal
        open={Boolean(toDelete)}
        onClose={() => !deleting && setToDelete(null)}
        title={`Delete "${toDelete?.title}"?`}
        description="Students will no longer see this exam. Existing sessions and grades are kept, but they'll show as a deleted exam."
        footer={
          <>
            <Button variant="secondary" onClick={() => setToDelete(null)} disabled={deleting}>Cancel</Button>
            <Button variant="danger" icon={Trash2} loading={deleting} onClick={confirmDelete}>Delete exam</Button>
          </>
        }
      />
    </>
  );
}
