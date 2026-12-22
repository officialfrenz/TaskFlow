// TaskFlow Phase 5: Email Service
// Nodemailer transporter for sending notification emails

const nodemailer = require('nodemailer');

let transporter = null;

function createTransporter() {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'localhost',
    port: parseInt(process.env.SMTP_PORT || '1025', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER && process.env.SMTP_PASS
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });

  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  const transport = createTransporter();
  const info = await transport.sendMail({
    from: process.env.SMTP_FROM || 'noreply@taskflow.local',
    to,
    subject,
    text,
    html,
  });
  return info;
}

async function sendTaskAssignedEmail({ to, taskTitle, projectName, assigneeName }) {
  return sendEmail({
    to,
    subject: `You've been assigned to "${taskTitle}" in ${projectName}`,
    text: `Hi ${assigneeName},\n\nYou have been assigned to the task "${taskTitle}" in project "${projectName}".\n\nLog in to TaskFlow to view details.\n\n— TaskFlow Team`,
    html: `<p>Hi <b>${assigneeName}</b>,</p><p>You have been assigned to the task "<b>${taskTitle}</b>" in project "<b>${projectName}</b>".</p><p>Log in to TaskFlow to view details.</p>`,
  });
}

async function sendTaskCompletedEmail({ to, taskTitle, projectName, completedBy }) {
  return sendEmail({
    to,
    subject: `Task completed: "${taskTitle}" in ${projectName}`,
    text: `Hi,\n\nThe task "${taskTitle}" in project "${projectName}" has been marked as done by ${completedBy}.\n\n— TaskFlow Team`,
    html: `<p>Hi,</p><p>The task "<b>${taskTitle}</b>" in project "<b>${projectName}</b>" has been marked as done by <b>${completedBy}</b>.</p>`,
  });
}

async function sendWelcomeEmail({ to, name }) {
  return sendEmail({
    to,
    subject: 'Welcome to TaskFlow!',
    text: `Hi ${name},\n\nWelcome to TaskFlow — your team project manager. Start by creating your first project.\n\n— TaskFlow Team`,
    html: `<p>Hi <b>${name}</b>,</p><p>Welcome to <b>TaskFlow</b> — your team project manager. Start by creating your first project.</p>`,
  });
}

module.exports = {
  createTransporter,
  sendEmail,
  sendTaskAssignedEmail,
  sendTaskCompletedEmail,
  sendWelcomeEmail,
};
