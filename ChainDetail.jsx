import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowLeft,
  Check,
  GripVertical,
  Lock,
  PartyPopper,
  Plus,
  Unlock,
} from 'lucide-react';
import api from '../api/client';

function SortableTask({ task, chainId }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task._id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.85 : 1,
  };

  const statusBadge =
    task.status === 'completed'
      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
      : task.status === 'locked'
        ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';

  return (
    <li ref={setNodeRef} style={style} className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex gap-2 p-3 sm:p-4">
        <button
          type="button"
          className="mt-1 cursor-grab touch-none rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/tasks/${task._id}`} className="font-semibold text-slate-900 hover:text-brand-600 dark:text-white dark:hover:text-brand-400">
              {task.title}
            </Link>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusBadge}`}>
              {task.status}
            </span>
          </div>
          {task.description && (
            <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">{task.description}</p>
          )}
          {task.deadline && (
            <p className="mt-2 text-xs text-slate-500">
              Deadline: {new Date(task.deadline).toLocaleString()}
            </p>
          )}
          {task.status === 'pending' && (
            <button
              type="button"
              onClick={async () => {
                await api.put(`/tasks/${task._id}`, { status: 'completed' });
                window.dispatchEvent(new CustomEvent('chain-refresh', { detail: { chainId } }));
              }}
              className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700 sm:hidden"
            >
              <Check className="h-4 w-4" /> Mark complete
            </button>
          )}
        </div>
        <div className="hidden shrink-0 sm:flex sm:flex-col sm:items-end sm:gap-2">
          {task.status === 'pending' && (
            <button
              type="button"
              onClick={async () => {
                await api.put(`/tasks/${task._id}`, { status: 'completed' });
                window.dispatchEvent(new CustomEvent('chain-refresh', { detail: { chainId } }));
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <Check className="h-4 w-4" /> Complete
            </button>
          )}
          {task.status === 'locked' && (
            <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <Lock className="h-3.5 w-3.5" /> Locked
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

export default function ChainDetail() {
  const { id } = useParams();
  const [chain, setChain] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/chains/${id}`);
      setChain(data.chain);
      setError('');
    } catch {
      setError('Could not load chain');
      setChain(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.chainId === id) load();
    };
    window.addEventListener('chain-refresh', handler);
    return () => window.removeEventListener('chain-refresh', handler);
  }, [id, load]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const tasks = chain?.tasks || [];
  const taskIds = tasks.map((t) => t._id);

  async function handleDragEnd(event) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = taskIds.indexOf(active.id);
    const newIndex = taskIds.indexOf(over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const newOrder = arrayMove(tasks, oldIndex, newIndex).map((t) => t._id);
    try {
      const { data } = await api.put(`/chains/${id}/reorder`, { taskIds: newOrder });
      setChain(data.chain);
    } catch {
      setError('Reorder failed');
    }
  }

  async function addTask(e) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAdding(true);
    try {
      await api.post('/tasks', {
        chainId: id,
        title: newTitle.trim(),
      });
      setNewTitle('');
      await load();
    } catch {
      setError('Could not add task');
    } finally {
      setAdding(false);
    }
  }

  async function markChainComplete() {
    try {
      const { data } = await api.post(`/chains/${id}/complete`);
      setChain(data.chain);
    } catch {
      setError('Could not complete chain');
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  if (!chain) {
    return (
      <p className="text-center text-slate-600 dark:text-slate-400">{error || 'Chain not found.'}</p>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400">
          <ArrowLeft className="h-4 w-4" /> Back to dashboard
        </Link>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">{chain.chainName}</h1>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              Drag tasks to change order. Dependencies update automatically.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {chain.completionStatus !== 'completed' && (
              <button
                type="button"
                onClick={markChainComplete}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-md hover:bg-emerald-700"
              >
                <PartyPopper className="h-4 w-4" /> Mark chain complete
              </button>
            )}
          </div>
        </div>

        <div className="mt-6">
          <div className="flex justify-between text-sm text-slate-600 dark:text-slate-400">
            <span>Overall progress</span>
            <span>{chain.progressPercentage ?? 0}%</span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-500 to-cyan-500"
              style={{ width: `${chain.progressPercentage ?? 0}%` }}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={addTask} className="flex flex-col gap-2 sm:flex-row">
        <input
          placeholder="Add another task to this chain…"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 outline-none ring-brand-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
        <button
          type="submit"
          disabled={adding || !newTitle.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          <Plus className="h-5 w-5" /> Add task
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
        <h2 className="mb-4 flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
          <Unlock className="h-5 w-5 text-brand-500" /> Task sequence
        </h2>
        {tasks.length === 0 ? (
          <p className="text-slate-500">No tasks yet.</p>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
              <ul className="space-y-3">
                {tasks.map((task) => (
                  <SortableTask key={task._id} task={task} chainId={id} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
}
