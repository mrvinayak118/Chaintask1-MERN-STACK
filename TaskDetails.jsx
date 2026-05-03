import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Lock, Sparkles } from 'lucide-react';
import api from '../api/client';

export default function TaskDetails() {
  const { id } = useParams();
  const [task, setTask] = useState(null);
  const [chainMeta, setChainMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get(`/tasks/${id}`);
        if (!cancelled) {
          setTask(data.task);
          setChainMeta(data.chain);
        }
      } catch {
        if (!cancelled) setError('Task not found');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function completeTask() {
    setSubmitting(true);
    setError('');
    try {
      await api.put(`/tasks/${id}`, { status: 'completed' });
      const { data } = await api.get(`/tasks/${id}`);
      setTask(data.task);
      setChainMeta(data.chain);
      window.dispatchEvent(new CustomEvent('chain-refresh', { detail: { chainId: data.task.chainId } }));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not complete task');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="text-center">
        <p className="text-slate-600 dark:text-slate-400">{error}</p>
        <Link to="/dashboard" className="mt-4 inline-block text-brand-600 dark:text-brand-400">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const dep = task.dependencyTaskId;
  const depBlocking =
    dep &&
    typeof dep === 'object' &&
    dep.status &&
    dep.status !== 'completed';

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <Link
        to={`/chains/${task.chainId}`}
        className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
      >
        <ArrowLeft className="h-4 w-4" /> Back to chain
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-brand-600 dark:text-brand-400">{chainMeta?.chainName}</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-slate-900 dark:text-white">{task.title}</h1>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${
              task.status === 'completed'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                : task.status === 'locked'
                  ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
            }`}
          >
            {task.status}
          </span>
        </div>

        {task.description && (
          <p className="mt-6 whitespace-pre-wrap text-slate-700 dark:text-slate-300">{task.description}</p>
        )}

        {task.deadline && (
          <div className="mt-6 rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-800/80">
            <p className="font-medium text-slate-800 dark:text-slate-200">Deadline</p>
            <p className="text-slate-600 dark:text-slate-400">{new Date(task.deadline).toLocaleString()}</p>
          </div>
        )}

        {dep && typeof dep === 'object' && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/50">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Depends on</p>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              {dep.title}{' '}
              <span className="text-xs capitalize text-slate-500">({dep.status})</span>
            </p>
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          {task.status === 'pending' && (
            <button
              type="button"
              onClick={completeTask}
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 font-semibold text-white shadow-md hover:bg-brand-700 disabled:opacity-60"
            >
              <Check className="h-5 w-5" />
              {submitting ? 'Saving…' : 'Mark complete'}
            </button>
          )}
          {task.status === 'locked' && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <Lock className="h-5 w-5 shrink-0" />
              <span className="text-sm">
                {depBlocking
                  ? `Complete “${dep.title}” first to unlock this task.`
                  : 'This task is locked until the previous step is done.'}
              </span>
            </div>
          )}
          {task.status === 'completed' && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              <Sparkles className="h-5 w-5" />
              <span className="text-sm font-medium">Nice work — this task is done.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
