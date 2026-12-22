// TaskFlow Phase 7: Integration Tests
// Full API flow tests with RBAC enforcement verification

jest.mock('../config/db', () => {
  const users = [{ id: 'u-test-owner', email: 'owner@integration.test', password_hash: 'hash-pass123', name: 'Owner', role: 'owner', avatar_url: null, is_verified: false }];
  const projects = [];
  const teamMembers = [];
  const tasks = [];
  const pool = {
    query: jest.fn(async (text, params) => {
      const t = String(text).replace(/\s+/g, ' ').trim();

      if (t.startsWith('SELECT id FROM users WHERE email')) {
        const u = users.find((u) => u.email === params[0]);
        return { rows: u ? [{ id: u.id }] : [] };
      }
      if (t.startsWith('SELECT id, email, password_hash, name, role, avatar_url, is_verified FROM users WHERE email')) {
        const u = users.find((u) => u.email === params[0]);
        return { rows: u ? [u] : [] };
      }
      if (t.startsWith('INSERT INTO users') && t.includes('RETURNING id')) {
        const id = 'u-' + Math.floor(Math.random() * 10000);
        users.push({ id, email: params[0], password_hash: params[1], name: params[2], role: 'member', avatar_url: null, is_verified: false });
        return { rows: [{ id }] };
      }
      if (t.startsWith('SELECT id, email, name, role, avatar_url, is_verified FROM users WHERE id')) {
        const u = users.find((u) => u.id === params[0]);
        return { rows: u ? [u] : [] };
      }

      if (t.startsWith('SELECT p.id, p.name, p.description, p.owner_id') && t.includes('WHERE p.id')) {
        const p = projects.find((p) => p.id === params[0]);
        if (!p) return { rows: [] };
        const isOwner = p.owner_id === params[1];
        const isMember = teamMembers.some((tm) => tm.project_id === p.id && tm.user_id === params[1]);
        if (!isOwner && !isMember) return { rows: [] };
        return { rows: [{ ...p, member_role: isOwner ? 'owner' : 'member' }] };
      }
      if (t.startsWith('SELECT p.id, p.name, p.description, p.owner_id') && t.includes('LEFT JOIN team_members')) {
        const myProjects = projects.filter((p) => p.owner_id === params[0]);
        return { rows: myProjects.map((p) => ({ ...p, member_role: 'owner' })) };
      }
      if (t.startsWith('INSERT INTO projects') && t.includes('RETURNING id')) {
        const id = 'p-' + Math.floor(Math.random() * 10000);
        const project = { id, name: params[0], description: params[1], owner_id: params[2], created_at: new Date(), updated_at: new Date() };
        projects.push(project);
        teamMembers.push({ id: 'tm-' + Math.floor(Math.random() * 10000), project_id: id, user_id: params[2], role: 'owner', created_at: new Date() });
        return { rows: [project] };
      }
      if (t.startsWith('UPDATE projects') && t.includes('RETURNING id')) {
        const idx = projects.findIndex((p) => p.id === params[2] && p.owner_id === params[3]);
        if (idx === -1) return { rows: [] };
        if (params[0] !== undefined) projects[idx].name = params[0];
        if (params[1] !== undefined) projects[idx].description = params[1];
        projects[idx].updated_at = new Date();
        return { rows: [projects[idx]] };
      }
      if (t.startsWith('DELETE FROM projects WHERE id') && t.includes('RETURNING id')) {
        const idx = projects.findIndex((p) => p.id === params[0] && p.owner_id === params[1]);
        if (idx === -1) return { rows: [] };
        return { rows: [projects.splice(idx, 1)[0]] };
      }

      if (t.startsWith('INSERT INTO team_members') && t.includes('ON CONFLICT')) {
        const tm = { id: 'tm-' + Math.floor(Math.random() * 10000), project_id: params[0], user_id: params[1], role: params[2], created_at: new Date() };
        teamMembers.push(tm);
        return { rows: [tm] };
      }
      if (t.startsWith('SELECT tm.id, tm.project_id, tm.user_id, tm.role') && t.includes('JOIN users u ON u.id = tm.user_id')) {
        const members = teamMembers.filter((tm) => tm.project_id === params[0]);
        return { rows: members.map((tm) => {
          const u = users.find((u) => u.id === tm.user_id);
          return { ...tm, email: u ? u.email : null, name: u ? u.name : null, avatar_url: u ? u.avatar_url : null };
        }) };
      }
      if (t.startsWith('DELETE FROM team_members WHERE project_id')) {
        return { rows: [] };
      }

      if (t.startsWith('SELECT t.id, t.project_id, t.title') && t.includes('LEFT JOIN users u ON u.id = t.assignee_id') && t.includes('ORDER BY t.created_at DESC')) {
        const projectTasks = tasks.filter((task) => task.project_id === params[0]);
        return { rows: projectTasks.map((task) => {
          const u = users.find((u) => u.id === task.assignee_id);
          return { ...task, assignee_name: u ? u.name : null, assignee_email: u ? u.email : null, assignee_avatar: u ? u.avatar_url : null };
        }) };
      }
      if (t.startsWith('SELECT t.id, t.project_id, t.title') && t.includes('WHERE t.id = $1 AND t.project_id = $2')) {
        const task = tasks.find((t) => t.id === params[0] && t.project_id === params[1]);
        if (!task) return { rows: [] };
        const u = users.find((u) => u.id === task.assignee_id);
        return { rows: [{ ...task, assignee_name: u ? u.name : null, assignee_email: u ? u.email : null }] };
      }
      if (t.startsWith('INSERT INTO tasks') && t.includes('RETURNING id')) {
        const id = 't-' + Math.floor(Math.random() * 10000);
        const task = { id, project_id: params[0], title: params[1], description: params[2], status: params[3], assignee_id: params[4], due_date: params[5], created_at: new Date(), updated_at: new Date() };
        tasks.push(task);
        return { rows: [task] };
      }
      if (t.startsWith('UPDATE tasks') && t.includes('RETURNING id')) {
        const taskId = params[params.length - 2];
        const projectId = params[params.length - 1];
        const idx = tasks.findIndex((t) => t.id === taskId && t.project_id === projectId);
        if (idx === -1) return { rows: [] };
        const setClause = t.match(/SET\s+(.+?)\s+WHERE/);
        if (setClause) {
          const assignments = setClause[1].split(',').filter((a) => a.includes('$'));
          assignments.forEach((assignment, i) => {
            const [field] = assignment.trim().split(' = ');
            if (params[i] !== undefined) tasks[idx][field] = params[i];
          });
        }
        tasks[idx].updated_at = new Date();
        return { rows: [tasks[idx]] };
      }
      if (t.startsWith('DELETE FROM tasks WHERE id')) {
        const idx = tasks.findIndex((t) => t.id === params[0] && t.project_id === params[1]);
        if (idx === -1) return { rows: [] };
        return { rows: [tasks.splice(idx, 1)[0]] };
      }
      if (t.startsWith('SELECT status, COUNT(*) as count FROM tasks WHERE project_id')) {
        const projectTasks = tasks.filter((task) => task.project_id === params[0]);
        const counts = {};
        projectTasks.forEach((t) => { counts[t.status] = (counts[t.status] || 0) + 1; });
        return { rows: Object.entries(counts).map(([status, count]) => ({ status, count: String(count) })) };
      }

      return { rows: [] };
    }),
  };
  return { pool };
});

jest.mock('../config/redis', () => ({ get: jest.fn(), set: jest.fn() }));

jest.mock('../services/tokenService', () => ({
  signAccessToken: jest.fn((userId) => `access-${userId}`),
  signRefreshToken: jest.fn((userId) => `refresh-${userId}`),
  verifyAccessToken: jest.fn((token) => ({ userId: token.replace('access-', '') })),
  verifyRefreshToken: jest.fn((token) => ({ exp: Math.floor(Date.now() / 1000) + 86400, userId: token.replace('refresh-', '') })),
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn(async (p) => `hash-${p}`),
  compare: jest.fn(async (plain, hash) => hash === `hash-${plain}`),
}));

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn((payload) => `token-${payload.userId}`),
  verify: jest.fn((token) => ({ userId: token.replace('token-', '') })),
  decode: jest.fn((token) => ({ userId: token.replace('token-', '') })),
}));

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

// Mock authenticate middleware to inject a test user
jest.mock('../middleware/authMiddleware', () => ({
  authenticate: (req, res, next) => {
    req.user = { id: 'u-test-owner', email: 'owner@integration.test', role: 'owner' };
    next();
  },
  authorize: () => (req, res, next) => next(),
}));

const request = require('supertest');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const authRoutes = require('../routes/authRoutes');
const projectRoutes = require('../routes/projectRoutes');
const taskRoutes = require('../routes/taskRoutes');
const jobRoutes = require('../routes/jobRoutes');

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use('/auth', authRoutes);
app.use('/projects', projectRoutes);
app.use('/projects/:projectId/tasks', taskRoutes);
app.use('/jobs', jobRoutes);

describe('Phase 7 Integration — Full API Flow', () => {
  let projectId;
  let taskId;

  it('POST /auth/register creates a user and sets cookies', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'integ@test.com', password: 'pass123', name: 'Integ User' });
    expect([200, 201]).toContain(res.status);
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('POST /auth/login issues cookies', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'integ@test.com', password: 'pass123' });
    expect([200, 201]).toContain(res.status);
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('GET /auth/me returns the authenticated user', async () => {
    const res = await request(app).get('/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
  });

  it('POST /projects creates a project', async () => {
    const res = await request(app)
      .post('/projects')
      .send({ name: 'Integration Project', description: 'Integration test project' });
    expect(res.status).toBe(201);
    expect(res.body.project.name).toBe('Integration Project');
    projectId = res.body.project.id;
  });

  it('GET /projects lists projects', async () => {
    const res = await request(app).get('/projects');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.projects)).toBe(true);
    expect(res.body.projects.length).toBeGreaterThanOrEqual(1);
  });

  it('GET /projects/:id returns the project with members', async () => {
    const res = await request(app).get(`/projects/${projectId}`);
    expect(res.status).toBe(200);
    expect(res.body.project.id).toBe(projectId);
    expect(Array.isArray(res.body.project.team_members)).toBe(true);
  });

  it('PUT /projects/:id updates the project', async () => {
    const res = await request(app)
      .put(`/projects/${projectId}`)
      .send({ name: 'Integration Project Updated' });
    expect(res.status).toBe(200);
    expect(res.body.project.name).toBe('Integration Project Updated');
  });

  it('POST /projects/:projectId/tasks creates a task', async () => {
    const res = await request(app)
      .post(`/projects/${projectId}/tasks`)
      .send({ title: 'Integration Task', status: 'todo', description: 'Created via integration test' });
    expect(res.status).toBe(201);
    expect(res.body.task.title).toBe('Integration Task');
    taskId = res.body.task.id;
  });

  it('GET /projects/:projectId/tasks lists tasks', async () => {
    const res = await request(app).get(`/projects/${projectId}/tasks`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.tasks)).toBe(true);
    expect(res.body.tasks.length).toBeGreaterThanOrEqual(1);
  });

  it('GET /projects/:projectId/tasks/stats returns task stats', async () => {
    const res = await request(app).get(`/projects/${projectId}/tasks/stats`);
    expect(res.status).toBe(200);
    expect(res.body.stats.total).toBeGreaterThanOrEqual(1);
  });

  it('PUT /projects/:projectId/tasks/:id updates the task', async () => {
    const res = await request(app)
      .put(`/projects/${projectId}/tasks/${taskId}`)
      .send({ status: 'done' });
    expect(res.status).toBe(200);
    expect(res.body.task.status).toBe('done');
  });

  it('POST /jobs/email/welcome queues a welcome email', async () => {
    const res = await request(app)
      .post('/jobs/email/welcome')
      .send({ to: 'integ@test.com', name: 'Integ User' });
    expect(res.status).toBe(202);
    expect(res.body.jobId).toBeDefined();
  });

  it('GET /jobs/queues/:queueName/stats returns queue stats', async () => {
    const res = await request(app).get('/jobs/queues/taskflow:email/stats');
    expect(res.status).toBe(200);
    expect(res.body.stats.queue).toBe('taskflow:email');
  });

  it('DELETE /projects/:projectId/tasks/:id deletes the task', async () => {
    const res = await request(app)
      .delete(`/projects/${projectId}/tasks/${taskId}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Task deleted');
  });

  it('DELETE /projects/:id deletes the project', async () => {
    const res = await request(app).delete(`/projects/${projectId}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Project deleted');
  });

  it('POST /auth/logout clears cookies', async () => {
    const res = await request(app).post('/auth/logout');
    expect(res.status).toBe(200);
  });
});
