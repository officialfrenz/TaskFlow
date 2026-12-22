jest.mock('../config/db', () => {
  const users = [];
  const projects = [];
  const teamMembers = [];
  const tasks = [];
  const pool = {
    query: jest.fn(async (text, params) => {
      const t = String(text).replace(/\s+/g, ' ').trim();

      // --- users ---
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

      // --- projects ---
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

      // --- team members ---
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

      // --- tasks ---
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

const authService = require('../services/authService');
const projectService = require('../services/projectService');
const taskService = require('../services/taskService');

describe('Phase 2 project service', () => {
  beforeEach(async () => {
    try { await authService.createUser({ email: 'owner@test.com', password: 'pass', name: 'Owner' }); } catch {}
    try { await authService.createUser({ email: 'member@test.com', password: 'pass', name: 'Member' }); } catch {}
  });

  it('creates a project and adds owner as team member', async () => {
    const owner = await authService.findUserByEmail('owner@test.com');
    const project = await projectService.createProject({ name: 'Alpha', description: 'desc', ownerId: owner.id });
    expect(project.name).toBe('Alpha');
    expect(project.owner_id).toBe(owner.id);
    expect(project.member_role).toBe('owner');
  });

  it('lists projects for a user', async () => {
    const owner = await authService.findUserByEmail('owner@test.com');
    await projectService.createProject({ name: 'Alpha', description: 'd', ownerId: owner.id });
    await projectService.createProject({ name: 'Beta', description: 'd', ownerId: owner.id });
    const list = await projectService.listProjects(owner.id);
    expect(list.length).toBeGreaterThanOrEqual(2);
  });

  it('gets a project with team members', async () => {
    const owner = await authService.findUserByEmail('owner@test.com');
    const project = await projectService.createProject({ name: 'Gamma', description: 'd', ownerId: owner.id });
    const member = await authService.findUserByEmail('member@test.com');
    await projectService.addTeamMember(project.id, member.id, 'member');
    const fetched = await projectService.getProject(project.id, owner.id);
    expect(fetched.team_members.length).toBeGreaterThanOrEqual(1);
  });

  it('updates and deletes a project (owner only)', async () => {
    const owner = await authService.findUserByEmail('owner@test.com');
    const project = await projectService.createProject({ name: 'Delta', description: 'd', ownerId: owner.id });
    const updated = await projectService.updateProject(project.id, owner.id, { name: 'Delta v2' });
    expect(updated.name).toBe('Delta v2');
    const deleted = await projectService.deleteProject(project.id, owner.id);
    expect(deleted.id).toBe(project.id);
  });
});

describe('Phase 2 task service', () => {
  beforeEach(async () => {
    try { await authService.createUser({ email: 'o@test.com', password: 'pass', name: 'Owner' }); } catch {}
    try { await authService.createUser({ email: 'a@test.com', password: 'pass', name: 'Assignee' }); } catch {}
  });

  it('creates, lists, updates, and deletes tasks', async () => {
    const owner = await authService.findUserByEmail('o@test.com');
    const assignee = await authService.findUserByEmail('a@test.com');
    const project = await projectService.createProject({ name: 'Proj', description: 'd', ownerId: owner.id });

    const task = await taskService.createTask(project.id, {
      title: 'Task 1', description: 'desc', status: 'todo', assignee_id: assignee.id, due_date: '2026-12-31',
    });
    expect(task.title).toBe('Task 1');
    expect(task.status).toBe('todo');

    const list = await taskService.listTasks(project.id, owner.id);
    expect(list.length).toBe(1);

    const updated = await taskService.updateTask(task.id, project.id, { status: 'done' });
    expect(updated.status).toBe('done');

    const deleted = await taskService.deleteTask(task.id, project.id);
    expect(deleted.id).toBe(task.id);
  });

  it('returns task stats', async () => {
    const owner = await authService.findUserByEmail('o@test.com');
    const project = await projectService.createProject({ name: 'Stats', description: 'd', ownerId: owner.id });
    await taskService.createTask(project.id, { title: 'T1', status: 'todo' });
    await taskService.createTask(project.id, { title: 'T2', status: 'done' });
    await taskService.createTask(project.id, { title: 'T3', status: 'done' });
    const stats = await taskService.taskStats(project.id);
    expect(stats.total).toBe(3);
    expect(stats.byStatus.done).toBe(2);
    expect(stats.byStatus.todo).toBe(1);
  });
});
