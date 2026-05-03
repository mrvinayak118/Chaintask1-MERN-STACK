import { Task, TASK_STATUS } from '../models/Task.js';
import { Notification } from '../models/Notification.js';

/**
 * After a task is marked completed, unlock the next task in chain (same chainId, next order).
 */
export async function unlockNextTaskAfterComplete(completedTask) {
  const next = await Task.findOne({
    chainId: completedTask.chainId,
    dependencyTaskId: completedTask._id,
  });

  if (!next) return null;

  if (next.status === TASK_STATUS.LOCKED) {
    next.status = TASK_STATUS.PENDING;
    await next.save();
    await Notification.create({
      userId: completedTask.userId,
      title: 'Task unlocked',
      message: `"${next.title}" is now available.`,
      type: 'unlock',
      meta: { taskId: next._id, chainId: completedTask.chainId },
    });
  }
  return next;
}
