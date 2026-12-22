// TaskFlow Phase 5: Job Routes
const express = require('express');
const { authenticate } = require('../middleware/authMiddleware');
const {
  enqueueWelcomeEmail,
  enqueueTaskAssignedEmail,
  enqueueTaskCompletedEmail,
  enqueueCleanupOldTasks,
  enqueueCleanupExpiredResets,
  getQueueStats,
  getDeadLetterJobs,
  retryDeadLetterJob,
} = require('../controllers/jobController');

const router = express.Router();

// Email notification jobs
router.post('/email/welcome', authenticate, enqueueWelcomeEmail);
router.post('/email/task-assigned', authenticate, enqueueTaskAssignedEmail);
router.post('/email/task-completed', authenticate, enqueueTaskCompletedEmail);

// Cleanup jobs
router.post('/cleanup/old-tasks', authenticate, enqueueCleanupOldTasks);
router.post('/cleanup/expired-resets', authenticate, enqueueCleanupExpiredResets);

// Queue monitoring
router.get('/queues/:queueName/stats', authenticate, getQueueStats);
router.get('/dead-letter', authenticate, getDeadLetterJobs);
router.post('/dead-letter/:jobId/retry', authenticate, retryDeadLetterJob);

module.exports = router;
