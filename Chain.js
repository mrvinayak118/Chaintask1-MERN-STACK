import mongoose from 'mongoose';

const chainSchema = new mongoose.Schema(
  {
    chainName: { type: String, required: true, trim: true },
    /**
     * Ordered list of task ids. Order defines sequence and dependency:
     * task[i].dependencyTaskId = task[i-1]._id (first has null).
     */
    tasks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
    completionStatus: {
      type: String,
      enum: ['in_progress', 'completed'],
      default: 'in_progress',
    },
    progressPercentage: { type: Number, default: 0, min: 0, max: 100 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

chainSchema.index({ userId: 1, chainName: 1 });

export const Chain = mongoose.model('Chain', chainSchema);
