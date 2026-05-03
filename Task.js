import mongoose from 'mongoose';

export const TASK_STATUS = {
  LOCKED: 'locked',
  PENDING: 'pending',
  COMPLETED: 'completed',
};

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    deadline: { type: Date, default: null },
    status: {
      type: String,
      enum: Object.values(TASK_STATUS),
      default: TASK_STATUS.LOCKED,
    },
    /** Id of the task that must be completed before this one unlocks; null = first in chain */
    dependencyTaskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    chainId: { type: mongoose.Schema.Types.ObjectId, ref: 'Chain', required: true, index: true },
    order: { type: Number, default: 0 },
    reminderSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

taskSchema.index({ chainId: 1, order: 1 });

export const Task = mongoose.model('Task', taskSchema);
