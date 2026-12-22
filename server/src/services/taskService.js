const { pool } = require('../config/db');

async function listTasks(projectId, userId) {
  const { rows } = await pool.query(
    `SELECT t.id, t.project_id, t.title, t.description, t.status,
            t.assignee_id, t.due_date, t.created_at, t.updated_at,
            u.name as assignee_name, u.email as assignee_email, u.avatar_url as assignee_avatar
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assignee_id
     WHERE t.project_id = $1
     ORDER BY t.created_at DESC`,
    [projectId]
  );
  return rows;
}

async function getTask(taskId, projectId) {
  const { rows } = await pool.query(
    `SELECT t.id, t.project_id, t.title, t.description, t.status,
            t.assignee_id, t.due_date, t.created_at, t.updated_at,
            u.name as assignee_name, u.email as assignee_email
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assignee_id
     WHERE t.id = $1 AND t.project_id = $2`,
    [taskId, projectId]
  );
  return rows[0];
}

async function createTask(projectId, { title, description, status, assignee_id, due_date }) {
  const { rows } = await pool.query(
    `INSERT INTO tasks (project_id, title, description, status, assignee_id, due_date)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, project_id, title, description, status, assignee_id, due_date, created_at, updated_at`,
    [projectId, title, description, status || 'todo', assignee_id || null, due_date || null]
  );
  return rows[0];
}

async function updateTask(taskId, projectId, fields) {
  const allowed = ['title', 'description', 'status', 'assignee_id', 'due_date'];
  const updates = [];
  const values = [];
  let idx = 1;
  for (const key of allowed) {
    if (key in fields) {
      updates.push(`${key} = $${idx}`);
      values.push(fields[key]);
      idx++;
    }
  }
  if (updates.length === 0) return null;
  updates.push(`updated_at = NOW()`);
  values.push(taskId, projectId);
  const query = `
    UPDATE tasks
    SET ${updates.join(', ')}
    WHERE id = $${idx} AND project_id = $${idx + 1}
    RETURNING id, project_id, title, description, status, assignee_id, due_date, created_at, updated_at
  `;
  const { rows } = await pool.query(query, values);
  return rows[0];
}

async function deleteTask(taskId, projectId) {
  const { rows } = await pool.query(
    'DELETE FROM tasks WHERE id = $1 AND project_id = $2 RETURNING id',
    [taskId, projectId]
  );
  return rows[0];
}

async function taskStats(projectId) {
  const { rows } = await pool.query(
    `SELECT status, COUNT(*) as count
     FROM tasks
     WHERE project_id = $1
     GROUP BY status`,
    [projectId]
  );
  const total = rows.reduce((sum, r) => sum + parseInt(r.count, 10), 0);
  const byStatus = {};
  rows.forEach((r) => { byStatus[r.status] = parseInt(r.count, 10); });
  return { total, byStatus };
}

module.exports = {
  listTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask,
  taskStats,
};
