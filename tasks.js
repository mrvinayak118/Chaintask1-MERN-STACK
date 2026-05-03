import { Router } from 'express';
import mongoose from 'mongoose';
import { body, validationResult } from 'express-validator';
import { Chain } from '../models/Chain.js';
import { Task, TASK_STATUS } from '../models/Task.js';
import { authRequired } from '../middleware/auth.js';
import { recalculateChainProgress } from '../utils/chainProgress.js';
import { unlockNextTaskAfterComplete } from '../utils/taskUnlock.js';
import { Notification } from '../models/Notification.js';

export const tasksRouter = Router();
tasksRouter.use(authRequired);

async function relinkChainTasks(chainId, userId) {
  const all = await Task.find({ chainId, userId }).sort({ order: 1 });
  let prevId = null;
  for (let i = 0; i < all.length; i++) {
    const t = all[i];
    t.order = i;
    t.dependencyTaskId = prevId;
    const pred = prevId ? await Task.findById(prevId) : null;
    const predDone = !pred || pred.status === TASK_STATUS.COMPLETED;
    if (i === 0) {
      if (t.status !== TASK_STATUS.COMPLETED) t.status = TASK_STATUS.PENDING;
    } else if (!predDone) {
      if (t.status !== TASK_STATUS.COMPLETED) t.status = TASK_STATUS.LOCKED;
    } else if (t.status !== TASK_STATUS.COMPLETED) {
      t.status = TASK_STATUS.PENDING;
    }
    await t.save();
    prevId = t._id;
  }
  const chain = await Chain.findOne({ _id: chainId, userId });
  if (chain) {
    const refreshed = await Task.find({ chainId }).sort({ order: 1 });
    chain.tasks = refreshed.map((x) => x._id);
    await chain.save();
  }
  return all;
}

tasksRouter.post(
  '/',
  body('chainId').notEmpty(),
  body('title').trim().notEmpty(),
  body('description').optional().isString(),
  body('deadline').optional({ nullable: true }).isISO8601().toDate(),
  body('afterTaskId').optional(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Validation failed', errors: errors.array() });
    }
    const { chainId, title, description, deadline, afterTaskId } = req.body;
    const chain = await Chain.findOne({ _id: chainId, userId: req.userId });
    if (!chain) return res.status(404).json({ message: 'Chain not found' });

    const tasksInChain = await Task.find({ chainId }).sort({ order: 1 });
    let newOrder;

    if (afterTaskId) {
      const idx = tasksInChain.findIndex((t) => t._id.toString() === String(afterTaskId));
      if (idx === -1) return res.status(400).json({ message: 'afterTaskId not in chain' });
      newOrder = idx + 1;
      await Task.updateMany({ chainId, order: { $gte: newOrder } }, { $inc: { order: 1 } });
    } else {
      newOrder = tasksInChain.length;
    }

    const rowBefore = newOrder > 0 ? await Task.findOne({ chainId, order: newOrder - 1 }) : null;
    const dependencyTaskId = rowBefore?._id || null;
    const depDone = !rowBefore || rowBefore.status === TASK_STATUS.COMPLETED;
    const status =
      tasksInChain.length === 0 && !afterTaskId
        ? TASK_STATUS.PENDING
        : depDone
          ? TASK_STATUS.PENDING
          : TASK_STATUS.LOCKED;

    const [createdDoc] = await Task.create([
      {
        title,
        description: description || '',
        deadline: deadline ? new Date(deadline) : null,
        status,
        dependencyTaskId,
        userId: req.userId,
        chainId,
        order: newOrder,
      },
    ]);

    await relinkChainTasks(chainId, req.userId);
    await recalculateChainProgress(chainId);
    const created = await Task.findById(createdDoc._id);
    return res.status(201).json({ task: created });
  }
);

tasksRouter.put(
  '/:id',
  body('title').optional().trim().notEmpty(),
  body('description').optional().isString(),
  body('deadline').optional({ nullable: true }).isISO8601().toDate(),
  body('status').optional().isIn(Object.values(TASK_STATUS)),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Validation failed', errors: errors.array() });
    }
    const task = await Task.findOne({ _id: req.params.id, userId: req.userId });
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const { title, description, deadline, status } = req.body;
    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (deadline !== undefined) task.deadline = deadline ? new Date(deadline) : null;

    if (status === TASK_STATUS.COMPLETED && task.status !== TASK_STATUS.COMPLETED) {
      const dep = task.dependencyTaskId
        ? await Task.findById(task.dependencyTaskId)
        : null;
      if (dep && dep.status !== TASK_STATUS.COMPLETED) {
        return res.status(400).json({ message: 'Complete the previous task first' });
      }
      task.status = TASK_STATUS.COMPLETED;
      await task.save();
      await unlockNextTaskAfterComplete(task);
      await recalculateChainProgress(task.chainId);
      const stats = await Task.aggregate([
        { $match: { chainId: new mongoose.Types.ObjectId(task.chainId) } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            done: { $sum: { $cond: [{ $eq: ['$status', TASK_STATUS.COMPLETED] }, 1, 0] } },
          },
        },
      ]);
      if (stats[0] && stats[0].total === stats[0].done) {
        await Notification.create({
          userId: req.userId,
          title: 'Chain finished',
          message: 'All tasks in this chain are completed.',
          type: 'chain_complete',
          meta: { chainId: task.chainId },
        });
      }
    } else if (status !== undefined) {
      task.status = status;
      await task.save();
      await recalculateChainProgress(task.chainId);
    } else {
      await task.save();
    }

    const fresh = await Task.findById(task._id);
    res.json({ task: fresh });
  }
);

tasksRouter.delete('/:id', async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, userId: req.userId });
  if (!task) return res.status(404).json({ message: 'Task not found' });

  const { chainId, order } = task;
  await Task.deleteOne({ _id: task._id });
  await Task.updateMany({ chainId, order: { $gt: order } }, { $inc: { order: -1 } });
  await relinkChainTasks(chainId, req.userId);
  await recalculateChainProgress(chainId);
  res.json({ message: 'Task deleted' });
});

tasksRouter.get('/:id', async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, userId: req.userId }).populate(
    'dependencyTaskId',
    'title status'
  );
  if (!task) return res.status(404).json({ message: 'Task not found' });
  const chain = await Chain.findById(task.chainId).select(
    'chainName completionStatus progressPercentage'
  );
  res.json({ task, chain });
});
