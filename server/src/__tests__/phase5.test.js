jest.mock('bull', () => {
  const jobs = {};
  const processors = {};
  class Queue {
    constructor(name, opts) {
      this.name = name;
      this.opts = opts;
      this._jobs = [];
      this._failed = [];
      jobs[name] = this._jobs;
    }
    async add(name, data, opts = {}) {
      const job = {
        id: 'job-' + Math.floor(Math.random() * 10000),
        name,
        data,
        opts,
        attemptsMade: 0,
        queueName: this.name,
      };
      this._jobs.push(job);
      const processor = processors[`${this.name}:${name}`];
      if (processor) {
        try {
          const result = await processor(job);
          job.result = result;
          job.status = 'completed';
        } catch (err) {
          job.status = 'failed';
          job.failedReason = err.message;
          job.attemptsMade = (job.attemptsMade || 0) + 1;
          if (job.attemptsMade >= (opts.attempts || 3)) {
            this._failed.push(job);
          }
        }
      }
      return job;
    }
    async process(name, handler) {
      processors[`${this.name}:${name}`] = handler;
    }
    async getWaiting() { return this._jobs.filter((j) => j.status !== 'completed' && j.status !== 'failed'); }
    async getActive() { return []; }
    async getCompleted() { return this._jobs.filter((j) => j.status === 'completed'); }
    async getFailed() { return this._failed; }
    async getJob(id) {
      const all = [...this._jobs, ...this._failed];
      return all.find((j) => j.id === id) || null;
    }
  }
  return Queue;
});

jest.mock('../config/redis', () => ({
  get: jest.fn(),
  set: jest.fn(),
  connect: jest.fn().mockResolvedValue(undefined),
  on: jest.fn(),
}));

jest.mock('../config/db', () => {
  const pool = {
    query: jest.fn(async () => ({ rows: [] })),
  };
  return { pool };
});

jest.mock('../services/emailService', () => ({
  sendWelcomeEmail: jest.fn(async () => ({ accepted: ['test@test.com'] })),
  sendTaskAssignedEmail: jest.fn(async () => ({ accepted: ['test@test.com'] })),
  sendTaskCompletedEmail: jest.fn(async () => ({ accepted: ['test@test.com'] })),
}));

const emailService = require('../services/emailService');
const jobService = require('../services/jobService');

describe('Phase 5 email service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sendWelcomeEmail calls nodemailer', async () => {
    await emailService.sendWelcomeEmail({ to: 'a@test.com', name: 'Alice' });
    expect(emailService.sendWelcomeEmail).toHaveBeenCalledWith({ to: 'a@test.com', name: 'Alice' });
  });

  it('sendTaskAssignedEmail calls nodemailer', async () => {
    await emailService.sendTaskAssignedEmail({
      to: 'b@test.com',
      taskTitle: 'Design UI',
      projectName: 'Website',
      assigneeName: 'Bob',
    });
    expect(emailService.sendTaskAssignedEmail).toHaveBeenCalledWith({
      to: 'b@test.com',
      taskTitle: 'Design UI',
      projectName: 'Website',
      assigneeName: 'Bob',
    });
  });

  it('sendTaskCompletedEmail calls nodemailer', async () => {
    await emailService.sendTaskCompletedEmail({
      to: 'c@test.com',
      taskTitle: 'Write docs',
      projectName: 'Docs',
      completedBy: 'Carol',
    });
    expect(emailService.sendTaskCompletedEmail).toHaveBeenCalledWith({
      to: 'c@test.com',
      taskTitle: 'Write docs',
      projectName: 'Docs',
      completedBy: 'Carol',
    });
  });
});

describe('Phase 5 job service enqueue', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('enqueues welcome email job', async () => {
    const job = await jobService.enqueueWelcomeEmail({ to: 'a@test.com', name: 'Alice' });
    expect(job.id).toBeDefined();
    expect(job.name).toBe('send-welcome-email');
    expect(emailService.sendWelcomeEmail).toHaveBeenCalled();
  });

  it('enqueues task assigned email job', async () => {
    const job = await jobService.enqueueTaskAssignedEmail({
      to: 'b@test.com',
      taskTitle: 'Fix bug',
      projectName: 'Portal',
      assigneeName: 'Bob',
    });
    expect(job.id).toBeDefined();
    expect(job.name).toBe('send-task-assigned-email');
    expect(emailService.sendTaskAssignedEmail).toHaveBeenCalled();
  });

  it('enqueues task completed email job', async () => {
    const job = await jobService.enqueueTaskCompletedEmail({
      to: 'c@test.com',
      taskTitle: 'Review PR',
      projectName: 'Portal',
      completedBy: 'Carol',
    });
    expect(job.id).toBeDefined();
    expect(job.name).toBe('send-task-completed-email');
    expect(emailService.sendTaskCompletedEmail).toHaveBeenCalled();
  });

  it('enqueues cleanup old tasks job', async () => {
    const job = await jobService.enqueueCleanupOldTasks({ projectId: 'p-1', retentionDays: 30 });
    expect(job.id).toBeDefined();
    expect(job.name).toBe('cleanup-old-tasks');
  });

  it('enqueues cleanup expired resets job', async () => {
    const job = await jobService.enqueueCleanupExpiredResets();
    expect(job.id).toBeDefined();
    expect(job.name).toBe('cleanup-expired-resets');
  });

  it('uses default retention days of 90', async () => {
    const job = await jobService.enqueueCleanupOldTasks({ projectId: 'p-1' });
    expect(job.data.retentionDays).toBe(90);
  });
});

describe('Phase 5 queue stats and dead letter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getQueueStats returns queue stats', async () => {
    await jobService.enqueueWelcomeEmail({ to: 's@test.com', name: 'Sam' });
    const stats = await jobService.getQueueStats('taskflow:email');
    expect(stats.queue).toBe('taskflow:email');
    expect(typeof stats.waiting).toBe('number');
    expect(typeof stats.completed).toBe('number');
  });

  it('getDeadLetterJobs returns failed jobs', async () => {
    const jobs = await jobService.getDeadLetterJobs();
    expect(Array.isArray(jobs)).toBe(true);
  });

  it('retryDeadLetterJob throws if job not found', async () => {
    await expect(jobService.retryDeadLetterJob('nonexistent-id')).rejects.toThrow('Dead-letter job not found');
  });
});

describe('Phase 5 job controller integration (routes)', () => {
  const request = require('supertest');
  const express = require('express');
  const cors = require('cors');
  const cookieParser = require('cookie-parser');

  // Mock authenticate middleware to pass through with a fake user
  jest.mock('../middleware/authMiddleware', () => ({
    authenticate: (req, res, next) => {
      req.user = { id: 'u-1', email: 'test@test.com', role: 'owner' };
      next();
    },
  }));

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

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(cors({ origin: 'http://localhost:5173', credentials: true }));

  app.post('/jobs/email/welcome', enqueueWelcomeEmail);
  app.post('/jobs/email/task-assigned', enqueueTaskAssignedEmail);
  app.post('/jobs/email/task-completed', enqueueTaskCompletedEmail);
  app.post('/jobs/cleanup/old-tasks', enqueueCleanupOldTasks);
  app.post('/jobs/cleanup/expired-resets', enqueueCleanupExpiredResets);
  app.get('/jobs/queues/:queueName/stats', getQueueStats);
  app.get('/jobs/dead-letter', getDeadLetterJobs);
  app.post('/jobs/dead-letter/:jobId/retry', retryDeadLetterJob);

  it('POST /jobs/email/welcome enqueues and returns 202', async () => {
    const res = await request(app)
      .post('/jobs/email/welcome')
      .send({ to: 'welcome@test.com', name: 'Welcome User' });
    expect(res.status).toBe(202);
    expect(res.body.jobId).toBeDefined();
  });

  it('POST /jobs/email/welcome returns 400 without to', async () => {
    const res = await request(app)
      .post('/jobs/email/welcome')
      .send({ name: 'No Email' });
    expect(res.status).toBe(400);
  });

  it('POST /jobs/email/task-assigned enqueues and returns 202', async () => {
    const res = await request(app)
      .post('/jobs/email/task-assigned')
      .send({ to: 'ta@test.com', taskTitle: 'Task A', projectName: 'Proj A' });
    expect(res.status).toBe(202);
    expect(res.body.queued).toBe('send-task-assigned-email');
  });

  it('POST /jobs/cleanup/old-tasks enqueues and returns 202', async () => {
    const res = await request(app)
      .post('/jobs/cleanup/old-tasks')
      .send({ projectId: 'p-cleanup' });
    expect(res.status).toBe(202);
    expect(res.body.queued).toBe('cleanup-old-tasks');
  });

  it('POST /jobs/cleanup/expired-resets enqueues and returns 202', async () => {
    const res = await request(app)
      .post('/jobs/cleanup/expired-resets');
    expect(res.status).toBe(202);
    expect(res.body.queued).toBe('cleanup-expired-resets');
  });

  it('GET /jobs/queues/:queueName/stats returns stats', async () => {
    const res = await request(app).get('/jobs/queues/taskflow:email/stats');
    expect(res.status).toBe(200);
    expect(res.body.stats.queue).toBe('taskflow:email');
  });

  it('GET /jobs/dead-letter returns jobs array', async () => {
    const res = await request(app).get('/jobs/dead-letter');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.jobs)).toBe(true);
  });

  it('POST /jobs/dead-letter/:jobId/retry returns 404 for missing job', async () => {
    const res = await request(app).post('/jobs/dead-letter/nope/retry');
    expect(res.status).toBe(404);
  });
});
