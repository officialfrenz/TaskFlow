// TaskFlow Phase 5: Job Controller
// Background job management endpoints

const jobService = require('../services/jobService');
const asyncHandler = require('../utils/asyncHandler');

const enqueueWelcomeEmail = asyncHandler(async (req, res) => {
  const { to, name } = req.body;
  if (!to) return res.status(400).json({ error: 'to is required' });
  const job = await jobService.enqueueWelcomeEmail({ to, name: name || 'User' });
  res.status(202).json({ jobId: job.id, queued: 'send-welcome-email' });
});

const enqueueTaskAssignedEmail = asyncHandler(async (req, res) => {
  const { to, taskTitle, projectName, assigneeName } = req.body;
  if (!to || !taskTitle || !projectName) {
    return res.status(400).json({ error: 'to, taskTitle, and projectName are required' });
  }
  const job = await jobService.enqueueTaskAssignedEmail({
    to,
    taskTitle,
    projectName,
    assigneeName: assigneeName || 'Team Member',
  });
  res.status(202).json({ jobId: job.id, queued: 'send-task-assigned-email' });
});

const enqueueTaskCompletedEmail = asyncHandler(async (req, res) => {
  const { to, taskTitle, projectName, completedBy } = req.body;
  if (!to || !taskTitle || !projectName) {
    return res.status(400).json({ error: 'to, taskTitle, and projectName are required' });
  }
  const job = await jobService.enqueueTaskCompletedEmail({
    to,
    taskTitle,
    projectName,
    completedBy: completedBy || 'System',
  });
  res.status(202).json({ jobId: job.id, queued: 'send-task-completed-email' });
});

const enqueueCleanupOldTasks = asyncHandler(async (req, res) => {
  const { projectId, retentionDays } = req.body;
  if (!projectId) return res.status(400).json({ error: 'projectId is required' });
  const job = await jobService.enqueueCleanupOldTasks({
    projectId,
    retentionDays: retentionDays || 90,
  });
  res.status(202).json({ jobId: job.id, queued: 'cleanup-old-tasks' });
});

const enqueueCleanupExpiredResets = asyncHandler(async (req, res) => {
  const job = await jobService.enqueueCleanupExpiredResets();
  res.status(202).json({ jobId: job.id, queued: 'cleanup-expired-resets' });
});

const getQueueStats = asyncHandler(async (req, res) => {
  const { queueName } = req.params;
  const stats = await jobService.getQueueStats(queueName);
  res.json({ stats });
});

const getDeadLetterJobs = asyncHandler(async (req, res) => {
  const jobs = await jobService.getDeadLetterJobs();
  res.json({ jobs });
});

const retryDeadLetterJob = asyncHandler(async (req, res) => {
  const { jobId } = req.params;
  try {
    const result = await jobService.retryDeadLetterJob(jobId);
    res.json(result);
  } catch (err) {
    if (err.message === 'Dead-letter job not found') {
      return res.status(404).json({ error: err.message });
    }
    throw err;
  }
});

module.exports = {
  enqueueWelcomeEmail,
  enqueueTaskAssignedEmail,
  enqueueTaskCompletedEmail,
  enqueueCleanupOldTasks,
  enqueueCleanupExpiredResets,
  getQueueStats,
  getDeadLetterJobs,
  retryDeadLetterJob,
};
