import { Router } from 'express';
import mongoose from 'mongoose';
import { body, query, validationResult } from 'express-validator';
import { Chain } from '../models/Chain.js';
import { Task, TASK_STATUS } from '../models/Task.js';
import { authRequired } from '../middleware/auth.js';
import { recalculateChainProgress } from '../utils/chainProgress.js';
import { Notification } from '../models/Notification.js';

export const chainsRouter = Router();
chainsRouter.use(authRequired);

chainsRouter.post(
  '/',
  body('chainName').trim().notEmpty(),
  body('tasks').isArray({ min: 1 }),
  body('tasks.*.title').trim().notEmpty(),
  body('tasks.*.description').optional().isString(),
  body('tasks.*.deadline').optional().isISO8601().toDate(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Validation failed', errors: errors.array() });
    }
    const { chainName, tasks: taskInputs } = req.body;
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const chain = await Chain.create(
        [{ chainName, userId: req.userId, tasks: [] }],
        { session }
      );
      const createdChain = chain[0];
      const taskIds = [];
      let prevId = null;
      for (let i = 0; i < taskInputs.length; i++) {
        const t = taskInputs[i];
        const deadline = t.deadline ? new Date(t.deadline) : null;
        const status = i === 0 ? TASK_STATUS.PENDING : TASK_STATUS.LOCKED;
        const task = await Task.create(
          [
            {
              title: t.title,
              description: t.description || '',
              deadline,
              status,
              dependencyTaskId: prevId,
              userId: req.userId,
              chainId: createdChain._id,
              order: i,
            },
          ],
          { session }
        );
        taskIds.push(task[0]._id);
        prevId = task[0]._id;
      }
      createdChain.tasks = taskIds;
      await createdChain.save({ session });
      await session.commitTransaction();
      await recalculateChainProgress(createdChain._id);
      const updated = await Chain.findById(createdChain._id).populate({
        path: 'tasks',
        options: { sort: { order: 1 } },
      });
      return res.status(201).json({ chain: updated });
    } catch (e) {
      await session.abortTransaction();
      console.error(e);
      return res.status(500).json({ message: 'Failed to create chain' });
    } finally {
      session.endSession();
    }
  }
);

chainsRouter.get(
  '/',
  query('search').optional().isString(),
  query('status').optional().isIn(['in_progress', 'completed', 'all']),
  async (req, res) => {
    const { search, status } = req.query;
    const filter = { userId: req.userId };
    if (status && status !== 'all') {
      filter.completionStatus = status;
    }
    if (search && String(search).trim()) {
      filter.chainName = new RegExp(String(search).trim(), 'i');
    }
    const chains = await Chain.find(filter)
      .sort({ updatedAt: -1 })
      .populate({
        path: 'tasks',
        options: { sort: { order: 1 } },
      });
    res.json({ chains });
  }
);

chainsRouter.get('/:id', async (req, res) => {
  const chain = await Chain.findOne({ _id: req.params.id, userId: req.userId }).populate({
    path: 'tasks',
    options: { sort: { order: 1 } },
  });
  if (!chain) return res.status(404).json({ message: 'Chain not found' });
  res.json({ chain });
});

/** Reorder tasks (drag-and-drop); updates order and dependency chain */
chainsRouter.put(
  '/:id/reorder',
  body('taskIds').isArray({ min: 1 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Validation failed', errors: errors.array() });
    }
    const chain = await Chain.findOne({ _id: req.params.id, userId: req.userId });
    if (!chain) return res.status(404).json({ message: 'Chain not found' });

    const { taskIds } = req.body;
    const existingIds = chain.tasks.map((id) => id.toString());
    if (taskIds.length !== existingIds.length) {
      return res.status(400).json({ message: 'Must include all tasks in the chain' });
    }
    const setNew = new Set(taskIds.map(String));
    if (setNew.size !== taskIds.length) return res.status(400).json({ message: 'Duplicate task ids' });
    for (const id of taskIds) {
      if (!existingIds.includes(String(id))) {
        return res.status(400).json({ message: 'Invalid task id for this chain' });
      }
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      let prevId = null;
      for (let i = 0; i < taskIds.length; i++) {
        const task = await Task.findOne({
          _id: taskIds[i],
          chainId: chain._id,
          userId: req.userId,
        }).session(session);
        if (!task) throw new Error('task missing');
        task.order = i;
        task.dependencyTaskId = prevId;
        prevId = task._id;

        const prevCompleted = task.dependencyTaskId
          ? await Task.findById(task.dependencyTaskId).session(session)
          : null;
        const depDone = !prevCompleted || prevCompleted.status === TASK_STATUS.COMPLETED;
        if (i === 0) {
          task.status =
            task.status === TASK_STATUS.COMPLETED ? TASK_STATUS.COMPLETED : TASK_STATUS.PENDING;
        } else if (!depDone) {
          task.status = TASK_STATUS.LOCKED;
        } else if (task.status !== TASK_STATUS.COMPLETED) {
          task.status = TASK_STATUS.PENDING;
        }
        await task.save({ session });
      }

      chain.tasks = taskIds.map((id) => new mongoose.Types.ObjectId(id));
      await chain.save({ session });
      await session.commitTransaction();
    } catch (e) {
      await session.abortTransaction();
      console.error(e);
      return res.status(500).json({ message: 'Failed to reorder tasks' });
    } finally {
      session.endSession();
    }

    await recalculateChainProgress(chain._id);
    const updated = await Chain.findById(chain._id).populate({
      path: 'tasks',
      options: { sort: { order: 1 } },
    });
    res.json({ chain: updated });
  }
);

chainsRouter.post('/:id/complete', async (req, res) => {
  const chain = await Chain.findOne({ _id: req.params.id, userId: req.userId });
  if (!chain) return res.status(404).json({ message: 'Chain not found' });
  await Task.updateMany(
    { chainId: chain._id, userId: req.userId },
    { $set: { status: TASK_STATUS.COMPLETED } }
  );
  chain.completionStatus = 'completed';
  chain.progressPercentage = 100;
  await chain.save();
  await Notification.create({
    userId: req.userId,
    title: 'Chain completed',
    message: `You marked "${chain.chainName}" as fully completed.`,
    type: 'chain_complete',
    meta: { chainId: chain._id },
  });
  const updated = await Chain.findById(chain._id).populate({
    path: 'tasks',
    options: { sort: { order: 1 } },
  });
  res.json({ chain: updated });
});
