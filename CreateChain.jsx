import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GripVertical, Plus, Trash2 } from 'lucide-react';
import api from '../api/client';

const emptyTask = () => ({ title: '', description: '', deadline: '' });

export default function CreateChain() {
  const navigate = useNavigate();
  const [chainName, setChainName] = useState('');
  const [tasks, setTasks] = useState([emptyTask(), emptyTask()]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function updateTask(i, field, value) {
    setTasks((prev) => {
      const next = [...prev];
      next[i] = { ...next[i], [field]: value };
      return next;
    });
  }

  function addRow() {
    setTasks((prev) => [...prev, emptyTask()]);
  }

  function removeRow(i) {
    if (tasks.length <= 1) return;
    setTasks((prev) => prev.filter((_, j) => j !== i));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const payloadTasks = tasks
      .map((t) => ({
        title: t.title.trim(),
        description: t.description.trim(),
        deadline: t.deadline ? new Date(t.deadline).toISOString() : undefined,
      }))
      .filter((t) => t.title.length > 0);

    if (!chainName.trim()) {
      setError('Chain name is required');
      return;
    }
    if (payloadTasks.length === 0) {
      setError('Add at least one task with a title');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/chains', {
        chainName: chainName.trim(),
        tasks: payloadTasks,
      });
      navigate(`/chains/${data.chain._id}`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create chain');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Create task chain</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Tasks run in order. The first task is unlocked; the rest stay locked until the previous one is completed.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {error && (
          <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="chainName" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Chain name
          </label>
          <input
            id="chainName"
            value={chainName}
            onChange={(e) => setChainName(e.target.value)}
            placeholder="e.g. Career roadmap"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 outline-none ring-brand-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 dark:text-white">Tasks in sequence</h2>
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" /> Add task
            </button>
          </div>

          <ol className="space-y-4">
            {tasks.map((task, i) => (
              <li
                key={i}
                className="relative rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-950/50"
              >
                <div className="absolute left-2 top-4 text-slate-400">
                  <GripVertical className="h-5 w-5" />
                </div>
                <div className="ml-8 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">
                      Step {i + 1}
                    </span>
                    {tasks.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(i)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                        aria-label="Remove task"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <input
                    placeholder="Task title"
                    value={task.title}
                    onChange={(e) => updateTask(i, 'title', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <textarea
                    placeholder="Description (optional)"
                    rows={2}
                    value={task.description}
                    onChange={(e) => updateTask(i, 'description', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="datetime-local"
                    value={task.deadline}
                    onChange={(e) => updateTask(i, 'deadline', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:max-w-xs"
                  />
                </div>
              </li>
            ))}
          </ol>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-brand-600 py-3 font-semibold text-white shadow-md hover:bg-brand-700 disabled:opacity-60"
        >
          {submitting ? 'Creating…' : 'Create chain'}
        </button>
      </form>
    </div>
  );
}
