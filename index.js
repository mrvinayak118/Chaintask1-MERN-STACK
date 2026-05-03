import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDb } from './config/db.js';
import { authRouter } from './routes/auth.js';
import { chainsRouter } from './routes/chains.js';
import { tasksRouter } from './routes/tasks.js';
import { notificationsRouter } from './routes/notifications.js';
import { startReminderJob } from './jobs/reminderJob.js';

if (!process.env.JWT_SECRET) {
  console.warn('Warning: JWT_SECRET is not set. Set it in .env for production.');
}

const app = express();
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(
  cors({
    origin: clientUrl,
    credentials: true,
  })
);
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'ChainTask API', developer: 'Devendra' });
});

/** Auth: POST /register, POST /login, GET /auth/me */
app.use(authRouter);

app.use('/chains', chainsRouter);
app.use('/tasks', tasksRouter);
app.use('/notifications', notificationsRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
});

const port = Number(process.env.PORT) || 5000;

async function main() {
  await connectDb();
  startReminderJob();
  app.listen(port, () => {
    console.log(`ChainTask API listening on http://localhost:${port}`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
