import { Router } from 'express';
import { Notification } from '../models/Notification.js';
import { authRequired } from '../middleware/auth.js';

export const notificationsRouter = Router();
notificationsRouter.use(authRequired);

notificationsRouter.get('/', async (req, res) => {
  const list = await Notification.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(50);
  res.json({ notifications: list });
});

notificationsRouter.patch('/:id/read', async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { read: true },
    { new: true }
  );
  if (!n) return res.status(404).json({ message: 'Not found' });
  res.json({ notification: n });
});

notificationsRouter.post('/read-all', async (req, res) => {
  await Notification.updateMany({ userId: req.userId, read: false }, { read: true });
  res.json({ ok: true });
});
