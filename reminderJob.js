import cron from 'node-cron';
import { Task, TASK_STATUS } from '../models/Task.js';
import { User } from '../models/User.js';
import { Chain } from '../models/Chain.js';
import { sendDeadlineReminder } from '../utils/email.js';
import { Notification } from '../models/Notification.js';

/**
 * Every hour: find tasks with deadline in next 24h, not completed, remind once per day window.
 */
export function startReminderJob() {
  cron.schedule('0 * * * *', async () => {
    try {
      const now = new Date();
      const dayAhead = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const tasks = await Task.find({
        deadline: { $gte: now, $lte: dayAhead },
        status: { $ne: TASK_STATUS.COMPLETED },
      }).populate('userId', 'email name');

      for (const task of tasks) {
        const user = task.userId;
        if (!user?.email) continue;
        const already = task.reminderSentAt && task.reminderSentAt > new Date(now.getTime() - 23 * 60 * 60 * 1000);
        if (already) continue;

        const chain = await Chain.findById(task.chainId).select('chainName');
        const sent = await sendDeadlineReminder({
          to: user.email,
          taskTitle: task.title,
          deadline: task.deadline,
          chainName: chain?.chainName || 'Your chain',
        });
        if (sent) {
          task.reminderSentAt = now;
          await task.save();
          await Notification.create({
            userId: user._id,
            title: 'Deadline approaching',
            message: `"${task.title}" is due within 24 hours.`,
            type: 'deadline',
            meta: { taskId: task._id },
          });
        }
      }
    } catch (e) {
      console.error('[reminderJob]', e);
    }
  });
}
