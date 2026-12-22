import { useId } from 'react';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import Button from '../../components/ui/Button.jsx';
import Field from '../../components/ui/Field.jsx';

let keySeq = 0;
export const newKey = () => `k${++keySeq}`;

export const emptyQuestion = (type) => ({
  key: newKey(),
  text: '',
  points: 10,
  options: type === 'multiple-choice' ? [1, 2, 3, 4].map((id) => ({ id, text: '' })) : [],
  correctOption: type === 'multiple-choice' ? 1 : null,
  testCases: [],
});

// Returns an error message per field for one question, or null if it is valid.
export const questionErrors = (q, type) => {
  const e = {};
  if (!q.text.trim()) e.text = 'Write the question.';
  if (!(Number(q.points) > 0)) e.points = 'Give it at least 1 point.';
  if (type === 'multiple-choice') {
    if (q.options.length < 2) e.options = 'Add at least two options.';
    else if (q.options.some((o) => !o.text.trim())) e.options = 'Fill in every option or remove the empty ones.';
    else if (!q.options.some((o) => o.id === q.correctOption)) e.options = 'Choose the correct option.';
  }
  return Object.keys(e).length ? e : null;
};

export default function QuestionEditor({ index, total, question: q, type, errors, onChange, onRemove, onMove }) {
  const groupId = useId();
  const set = (patch) => onChange({ ...q, ...patch });

  const setOption = (id, text) => set({ options: q.options.map((o) => (o.id === id ? { ...o, text } : o)) });
  const removeOption = (id) => {
    // Renumber so ids stay 1..n; keep the same option marked correct.
    const kept = q.options.filter((o) => o.id !== id);
    const correctText = q.options.find((o) => o.id === q.correctOption);
    const options = kept.map((o, i) => ({ ...o, id: i + 1 }));
    const correctIndex = kept.indexOf(correctText);
    set({ options, correctOption: correctIndex >= 0 ? correctIndex + 1 : null });
  };
  const addOption = () => set({ options: [...q.options, { id: q.options.length + 1, text: '' }] });

  const setCase = (i, patch) => set({ testCases: q.testCases.map((tc, j) => (j === i ? { ...tc, ...patch } : tc)) });

  return (
    <li className={clsx('panel p-5', errors && 'border-bad/50')}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="font-bold">Question {index + 1}</h3>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move question ${index + 1} up`}><ArrowUp className="h-4 w-4" /></Button>
          <Button variant="ghost" size="sm" onClick={() => onMove(1)} disabled={index === total - 1} aria-label={`Move question ${index + 1} down`}><ArrowDown className="h-4 w-4" /></Button>
          <Button variant="ghost" size="sm" className="text-bad" onClick={onRemove} disabled={total === 1} aria-label={`Remove question ${index + 1}`}><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <Field as="textarea" label="Question" value={q.text} onChange={(e) => set({ text: e.target.value })} error={errors?.text} rows={3} />
        <Field label="Points" type="number" min="1" value={q.points} onChange={(e) => set({ points: e.target.value })} error={errors?.points} />
      </div>

      {type === 'multiple-choice' && (
        <fieldset className="mt-5" aria-describedby={errors?.options ? `${groupId}-err` : undefined}>
          <legend className="label">Options <span className="font-normal text-muted">(select the correct one)</span></legend>
          <div className="space-y-2">
            {q.options.map((o) => (
              <div key={o.id} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`${groupId}-correct`}
                  checked={q.correctOption === o.id}
                  onChange={() => set({ correctOption: o.id })}
                  className="h-4 w-4 shrink-0 accent-[rgb(var(--ok))]"
                  aria-label={`Mark option ${o.id} as correct`}
                />
                <input
                  className={clsx('field', q.correctOption === o.id && 'border-ok/60')}
                  value={o.text}
                  onChange={(e) => setOption(o.id, e.target.value)}
                  placeholder={`Option ${o.id}`}
                  aria-label={`Option ${o.id}`}
                />
                <button
                  type="button"
                  onClick={() => removeOption(o.id)}
                  disabled={q.options.length <= 2}
                  className="rounded-md p-2 text-muted hover:text-bad disabled:opacity-30"
                  aria-label={`Remove option ${o.id}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          {errors?.options && <p id={`${groupId}-err`} className="mt-2 text-sm text-bad">{errors.options}</p>}
          {q.options.length < 8 && <Button variant="ghost" size="sm" icon={Plus} className="mt-2" onClick={addOption}>Add option</Button>}
        </fieldset>
      )}

      {type === 'coding' && (
        <fieldset className="mt-5">
          <legend className="label">Example test cases <span className="font-normal text-muted">(shown to students)</span></legend>
          <div className="space-y-2">
            {q.testCases.map((tc, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                <textarea className="field font-mono text-xs" rows={2} placeholder="Input" aria-label={`Test case ${i + 1} input`} value={tc.input} onChange={(e) => setCase(i, { input: e.target.value })} />
                <textarea className="field font-mono text-xs" rows={2} placeholder="Expected output" aria-label={`Test case ${i + 1} expected output`} value={tc.output} onChange={(e) => setCase(i, { output: e.target.value })} />
                <button type="button" onClick={() => set({ testCases: q.testCases.filter((_, j) => j !== i) })} className="rounded-md p-2 text-muted hover:text-bad" aria-label={`Remove test case ${i + 1}`}>
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <Button variant="ghost" size="sm" icon={Plus} className="mt-2" onClick={() => set({ testCases: [...q.testCases, { input: '', output: '' }] })}>Add test case</Button>
        </fieldset>
      )}
    </li>
  );
}
