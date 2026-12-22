import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, CheckSquare, Code2, PenLine, Plus, Save, X } from 'lucide-react';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import Button from '../../components/ui/Button.jsx';
import Field from '../../components/ui/Field.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import QuestionEditor, { emptyQuestion, newKey, questionErrors } from './QuestionEditor.jsx';
import { examAPI } from '../../api/services.js';
import { errorMessage } from '../../api/client.js';
import { toast } from '../../store/toastStore.js';

const TYPES = [
  { key: 'multiple-choice', label: 'Multiple choice', hint: 'Graded automatically', icon: CheckSquare },
  { key: 'writing', label: 'Written', hint: 'Graded by you', icon: PenLine },
  { key: 'coding', label: 'Coding', hint: 'Graded by you', icon: Code2 },
];

const DEFAULT_RULES = [
  'Keep your camera on and your face visible throughout the exam',
  'Do not switch tabs or leave fullscreen',
  'No other people, notes or devices in the room',
  'Keep the room quiet',
];

// datetime-local wants local "YYYY-MM-DDTHH:mm".
const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const blankForm = {
  title: '',
  description: '',
  type: 'multiple-choice',
  duration: 30,
  passingScore: 60,
  scheduledAt: '',
  status: 'active',
  generalInstructions: '',
  proctoringRules: DEFAULT_RULES,
};

export default function ExamEditor() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(examId);

  const [form, setForm] = useState(editing ? null : blankForm);
  const [questions, setQuestions] = useState([emptyQuestion('multiple-choice')]);
  const [newRule, setNewRule] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    if (!editing) return;
    examAPI
      .getById(examId)
      .then(({ data: { exam } }) => {
        setForm({
          title: exam.title || '',
          description: exam.description || '',
          type: exam.type,
          duration: exam.duration,
          passingScore: exam.passingScore ?? 60,
          scheduledAt: toLocalInput(exam.scheduledAt),
          status: exam.status || 'active',
          generalInstructions: exam.generalInstructions || '',
          proctoringRules: exam.proctoringRules?.length ? exam.proctoringRules : DEFAULT_RULES,
        });
        setQuestions(
          exam.questions?.length
            ? exam.questions.map((q) => ({
                key: newKey(),
                _id: q._id, // keep ids so existing answers still match their questions
                text: q.text || '',
                points: q.points ?? 10,
                options: (q.options || []).map((o) => ({ id: o.id, text: o.text || '' })),
                correctOption: q.correctOption ?? null,
                testCases: (q.testCases || []).map((tc) => ({ input: tc.input || '', output: tc.output || '' })),
              }))
            : [emptyQuestion(exam.type)]
        );
      })
      .catch((err) => setLoadError(errorMessage(err, 'This exam could not be loaded.')));
  }, [editing, examId]);

  if (loadError) return <p className="panel p-6 text-bad" role="alert">{loadError}</p>;
  if (!form) return <PageLoader />;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const changeType = (type) => {
    setForm({ ...form, type });
    // Give every question the fields the new type needs.
    setQuestions((qs) =>
      qs.map((q) =>
        type === 'multiple-choice' && q.options.length < 2
          ? { ...q, options: emptyQuestion(type).options, correctOption: 1 }
          : q
      )
    );
  };

  const formErrors = {
    title: !form.title.trim() && 'Give the exam a title.',
    duration: !(Number(form.duration) > 0) && 'Duration must be at least 1 minute.',
    passingScore: !(Number(form.passingScore) >= 0 && Number(form.passingScore) <= 100) && 'Use a percentage from 0 to 100.',
  };
  const qErrors = questions.map((q) => questionErrors(q, form.type));
  const errorCount = Object.values(formErrors).filter(Boolean).length + qErrors.filter(Boolean).length;
  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);
  const err = (key) => (showErrors ? formErrors[key] || undefined : undefined);

  const save = async (e) => {
    e.preventDefault();
    setShowErrors(true);
    if (errorCount) {
      toast('error', 'Fix the highlighted fields', `${errorCount} ${errorCount === 1 ? 'problem' : 'problems'} to fix before saving.`);
      return;
    }
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      type: form.type,
      duration: Number(form.duration),
      passingScore: Number(form.passingScore),
      scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
      status: form.status,
      generalInstructions: form.generalInstructions.trim(),
      proctoringRules: form.proctoringRules,
      questions: questions.map((q) => ({
        ...(q._id && { _id: q._id }),
        text: q.text.trim(),
        type: form.type,
        points: Number(q.points),
        ...(form.type === 'multiple-choice' && { options: q.options.map((o) => ({ id: o.id, text: o.text.trim() })), correctOption: q.correctOption }),
        ...(form.type === 'coding' && { testCases: q.testCases.filter((tc) => tc.input || tc.output).map((tc, i) => ({ id: i + 1, ...tc })) }),
      })),
    };
    setSaving(true);
    try {
      if (editing) await examAPI.update(examId, payload);
      else await examAPI.create(payload);
      toast('success', editing ? 'Exam saved' : 'Exam created', payload.title);
      navigate('/admin/exams');
    } catch (error) {
      toast('error', 'Could not save the exam', errorMessage(error));
      setSaving(false);
    }
  };

  const updateQuestion = (i, q) => setQuestions((qs) => qs.map((old, j) => (j === i ? q : old)));
  const moveQuestion = (i, dir) =>
    setQuestions((qs) => {
      const next = [...qs];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      return next;
    });

  const addRule = () => {
    const rule = newRule.trim();
    if (rule && !form.proctoringRules.includes(rule)) setForm({ ...form, proctoringRules: [...form.proctoringRules, rule] });
    setNewRule('');
  };

  return (
    <form onSubmit={save} noValidate>
      <PageHeader
        back={
          <Link to="/admin/exams" className="mb-3 inline-flex items-center gap-1.5 rounded text-sm text-muted hover:text-ink">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Exams
          </Link>
        }
        title={editing ? 'Edit exam' : 'New exam'}
        description={`${questions.length} ${questions.length === 1 ? 'question' : 'questions'}, ${totalPoints} points in total.`}
        actions={<Button type="submit" icon={Save} loading={saving}>{editing ? 'Save changes' : 'Create exam'}</Button>}
      />

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="details-h" className="panel space-y-4 p-5">
            <h2 id="details-h" className="font-bold">Details</h2>
            <Field label="Title" value={form.title} onChange={set('title')} error={err('title')} placeholder="e.g. Data Structures midterm" />
            <Field as="textarea" label="Description" value={form.description} onChange={set('description')} rows={2} hint="Shown to students on their dashboard." />
            <fieldset>
              <legend className="label">Question format</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {TYPES.map(({ key, label, hint, icon: Icon }) => (
                  <label
                    key={key}
                    className={clsx(
                      'flex cursor-pointer items-start gap-3 rounded-lg border p-3 focus-within:ring-2 focus-within:ring-brand',
                      form.type === key ? 'border-brand bg-brand/5' : 'border-line hover:bg-sunken'
                    )}
                  >
                    <input type="radio" name="exam-type" className="sr-only" checked={form.type === key} onChange={() => changeType(key)} />
                    <Icon className={clsx('mt-0.5 h-5 w-5 shrink-0', form.type === key ? 'text-brand' : 'text-muted')} aria-hidden="true" />
                    <span>
                      <span className="block text-sm font-semibold">{label}</span>
                      <span className="block text-xs text-muted">{hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </section>

          <section aria-labelledby="questions-h">
            <h2 id="questions-h" className="mb-3 font-bold">Questions</h2>
            <ol className="space-y-4">
              {questions.map((q, i) => (
                <QuestionEditor
                  key={q.key}
                  index={i}
                  total={questions.length}
                  question={q}
                  type={form.type}
                  errors={showErrors ? qErrors[i] : null}
                  onChange={(nq) => updateQuestion(i, nq)}
                  onRemove={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
                  onMove={(dir) => moveQuestion(i, dir)}
                />
              ))}
            </ol>
            <Button variant="secondary" icon={Plus} className="mt-4 w-full" onClick={() => setQuestions((qs) => [...qs, emptyQuestion(form.type)])}>
              Add question
            </Button>
          </section>
        </div>

        <div className="space-y-8">
          <section aria-labelledby="schedule-h" className="panel space-y-4 p-5">
            <h2 id="schedule-h" className="font-bold">Timing and grading</h2>
            <Field label="Duration (minutes)" type="number" min="1" value={form.duration} onChange={set('duration')} error={err('duration')} />
            <Field label="Pass mark (%)" type="number" min="0" max="100" value={form.passingScore} onChange={set('passingScore')} error={err('passingScore')} />
            <Field label="Opens at" type="datetime-local" value={form.scheduledAt} onChange={set('scheduledAt')} hint="Leave empty to open it right away." />
            <Field as="select" label="Visibility" value={form.status} onChange={set('status')} hint="Students only see open and scheduled exams.">
              <option value="active">Open</option>
              <option value="scheduled">Scheduled</option>
              <option value="draft">Draft (hidden)</option>
              <option value="completed">Closed (hidden)</option>
            </Field>
          </section>

          <section aria-labelledby="rules-h" className="panel space-y-4 p-5">
            <h2 id="rules-h" className="font-bold">Instructions and rules</h2>
            <Field as="textarea" label="Instructions" value={form.generalInstructions} onChange={set('generalInstructions')} rows={3} hint="Students read these before starting." />
            <div>
              <p className="label">Rules</p>
              <ul className="space-y-1.5">
                {form.proctoringRules.map((r) => (
                  <li key={r} className="flex items-start justify-between gap-2 rounded-lg bg-sunken px-3 py-2 text-sm">
                    <span>{r}</span>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, proctoringRules: form.proctoringRules.filter((x) => x !== r) })}
                      className="rounded p-0.5 text-muted hover:text-bad"
                      aria-label={`Remove rule: ${r}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex gap-2">
                <input
                  className="field"
                  value={newRule}
                  onChange={(e) => setNewRule(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addRule())}
                  placeholder="Add a rule"
                  aria-label="New rule"
                />
                <Button variant="secondary" onClick={addRule} disabled={!newRule.trim()}>Add</Button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
