import nodemailer from 'nodemailer';

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;
  transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user, pass },
  });
  return transporter;
}

export async function sendDeadlineReminder({ to, taskTitle, deadline, chainName }) {
  const t = getTransporter();
  if (!t) {
    console.warn('[email] SMTP not configured; skipping send');
    return false;
  }
  const from = process.env.EMAIL_FROM || 'ChainTask <noreply@localhost>';
  await t.sendMail({
    from,
    to,
    subject: `[ChainTask] Deadline reminder: ${taskTitle}`,
    text: `Hello,\n\nReminder: "${taskTitle}" in chain "${chainName}" has a deadline at ${new Date(deadline).toISOString()}.\n\n— ChainTask`,
    html: `<p>Hello,</p><p>Reminder: <strong>${escapeHtml(taskTitle)}</strong> in chain <strong>${escapeHtml(chainName)}</strong> has a deadline at <strong>${new Date(deadline).toLocaleString()}</strong>.</p><p>— ChainTask</p>`,
  });
  return true;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
