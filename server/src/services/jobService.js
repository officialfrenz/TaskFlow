// TaskFlow Phase 5: Job Service
// Bull queues for background jobs: email notifications, cleanup, dead-letter handling

const Queue = require('bull');
const redis = require('../config/redis');
const {
  sendWelcomeEmail,
  sendTaskAssignedEmail,
  sendTaskCompletedEmail,
} = require('./emailService');

// Queue names
const EMAIL_QUEUE = 'taskflow:email';
const CLEANUP_QUEUE = 'taskflow:cleanup';
const DEAD_LETTER_QUEUE = 'taskflow:dead-letter';

// Job options
const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 2000 },
  removeOnComplete: 100,
  removeOnFail: 50,
};

// Create queues (lazy — connect on first use)
let emailQueue = null;
let cleanupQueue = null;
let deadLetterQueue = null;

function getEmailQueue() {
  if (!emailQueue) {
    emailQueue = new Queue(EMAIL_QUEUE, {
      redis: { host: process.env.REDIS_HOST || 'localhost', port: parseInt(process.env.REDIS_PORT || '6379', 10) },
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
    setupEmailQueueProcessors(emailQueue);
  }
  return emailQueue;
}

function getCleanupQueue() {
  if (!cleanupQueue) {
    cleanupQueue = new Queue(CLEANUP_QUEUE, {
      redis: { host: process.env.REDIS_HOST || 'localhost', port: parseInt(process.env.REDIS_PORT || '6379', 10) },
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
    setupCleanupQueueProcessors(cleanupQueue);
  }
  return cleanupQueue;
}

function getDeadLetterQueue() {
  if (!deadLetterQueue) {
    deadLetterQueue = new Queue(DEAD_LETTER_QUEUE, {
      redis: { host: process.env.REDIS_HOST || 'localhost', port: parseInt(process.env.REDIS_PORT || '6379', 10) },
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
  }
  return deadLetterQueue;
}

function setupEmailQueueProcessors(queue) {
  // Welcome email job
  queue.process('send-welcome-email', async (job) => {
    const { to, name } = job.data;
    await sendWelcomeEmail({ to, name });
    return { sent: true, to };
  });

  // Task assigned email job
  queue.process('send-task-assigned-email', async (job) => {
    const { to, taskTitle, projectName, assigneeName } = job.data;
    await sendTaskAssignedEmail({ to, taskTitle, projectName, assigneeName });
    return { sent: true, to, taskTitle };
  });

  // Task completed email job
  queue.process('send-task-completed-email', async (job) => {
    const { to, taskTitle, projectName, completedBy } = job.data;
    await sendTaskCompletedEmail({ to, taskTitle, projectName, completedBy });
    return { sent: true, to, taskTitle };
  });
}

function setupCleanupQueueProcessors(queue) {
  // Cleanup old completed tasks (older than retention days)
  queue.process('cleanup-old-tasks', async (job) => {
    const { projectId, retentionDays = 90 } = job.data;
    const { pool } = require('../config/db');
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString();
    const { rows } = await pool.query(
      `DELETE FROM tasks
       WHERE project_id = $1 AND status = 'done' AND updated_at < $2
       RETURNING id`,
      [projectId, cutoff]
    );
    return { deleted: rows.length, deletedIds: rows.map((r) => r.id) };
  });

  // Cleanup expired password reset tokens
  queue.process('cleanup-expired-resets', async () => {
    const { pool } = require('../config/db');
    const { rows } = await pool.query(
      `DELETE FROM password_resets
       WHERE expires_at < now() OR used_at IS NOT NULL
       RETURNING id`,
      []
    );
    return { deleted: rows.length };
  });
}

// Failed job handler — moves permanently failed jobs to dead-letter queue
async function handleFailedJob(job, err) {
  try {
    const dlq = getDeadLetterQueue();
    await dlq.add(
      'failed-job',
      {
        queue: job.queueName,
        jobId: job.id,
        jobName: job.name,
        data: job.data,
        error: err.message,
        failedAt: new Date().toISOString(),
        attempts: job.attemptsMade,
      },
      { attempts: 1, removeOnFail: 1000 }
    );
    console.error(`[job] Job ${job.id} (${job.name}) failed permanently, moved to dead-letter queue`, err.message);
  } catch (dlqErr) {
    console.error('[job] Dead-letter queue error:', dlqErr.message);
  }
}

// ---- Public API: Add jobs to queues ----

async function enqueueWelcomeEmail({ to, name }) {
  const q = getEmailQueue();
  return q.add('send-welcome-email', { to, name });
}

async function enqueueTaskAssignedEmail({ to, taskTitle, projectName, assigneeName }) {
  const q = getEmailQueue();
  return q.add('send-task-assigned-email', { to, taskTitle, projectName, assigneeName });
}

async function enqueueTaskCompletedEmail({ to, taskTitle, projectName, completedBy }) {
  const q = getEmailQueue();
  return q.add('send-task-completed-email', { to, taskTitle, projectName, completedBy });
}

async function enqueueCleanupOldTasks({ projectId, retentionDays = 90 }) {
  const q = getCleanupQueue();
  return q.add('cleanup-old-tasks', { projectId, retentionDays });
}

async function enqueueCleanupExpiredResets() {
  const q = getCleanupQueue();
  return q.add('cleanup-expired-resets', {});
}

// ---- Queue inspection ----

async function getQueueStats(queueName) {
  const queues = {
    [EMAIL_QUEUE]: getEmailQueue(),
    [CLEANUP_QUEUE]: getCleanupQueue(),
    [DEAD_LETTER_QUEUE]: getDeadLetterQueue(),
  };
  const q = queues[queueName];
  if (!q) throw new Error(`Unknown queue: ${queueName}`);
  const [waiting, active, completed, failed] = await Promise.all([
    q.getWaiting(),
    q.getActive(),
    q.getCompleted(),
    q.getFailed(),
  ]);
  return {
    queue: queueName,
    waiting: waiting.length,
    active: active.length,
    completed: completed.length,
    failed: failed.length,
  };
}

async function getDeadLetterJobs() {
  const q = getDeadLetterQueue();
  const jobs = await q.getFailed();
  return jobs.map((j) => ({
    id: j.id,
    name: j.name,
    data: j.data,
    error: j.failedReason,
    failedAt: j.finishedOn,
    attempts: j.attemptsMade,
  }));
}

async function retryDeadLetterJob(jobId) {
  const q = getDeadLetterQueue();
  const job = await q.getJob(jobId);
  if (!job) throw new Error('Dead-letter job not found');
  const { queue: sourceQueue, jobName, data } = job.data;
  const target = sourceQueue === EMAIL_QUEUE ? getEmailQueue() : getCleanupQueue();
  await target.add(jobName, data);
  await job.remove();
  return { retried: true, jobId };
}

module.exports = {
  EMAIL_QUEUE,
  CLEANUP_QUEUE,
  DEAD_LETTER_QUEUE,
  getEmailQueue,
  getCleanupQueue,
  getDeadLetterQueue,
  enqueueWelcomeEmail,
  enqueueTaskAssignedEmail,
  enqueueTaskCompletedEmail,
  enqueueCleanupOldTasks,
  enqueueCleanupExpiredResets,
  getQueueStats,
  getDeadLetterJobs,
  retryDeadLetterJob,
  handleFailedJob,
  DEFAULT_JOB_OPTIONS,
};
