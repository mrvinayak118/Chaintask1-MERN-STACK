import { Chain } from '../models/Chain.js';
import { Task, TASK_STATUS } from '../models/Task.js';

export async function recalculateChainProgress(chainId) {
  const tasks = await Task.find({ chainId }).sort({ order: 1 });
  if (tasks.length === 0) {
    await Chain.findByIdAndUpdate(chainId, {
      progressPercentage: 0,
      completionStatus: 'in_progress',
    });
    return { progressPercentage: 0, completionStatus: 'in_progress' };
  }
  const completed = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
  const progressPercentage = Math.round((completed / tasks.length) * 100);
  const allDone = completed === tasks.length;
  await Chain.findByIdAndUpdate(chainId, {
    progressPercentage,
    completionStatus: allDone ? 'completed' : 'in_progress',
  });
  return {
    progressPercentage,
    completionStatus: allDone ? 'completed' : 'in_progress',
  };
}
