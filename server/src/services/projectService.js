const { pool } = require('../config/db');

async function listProjects(userId) {
  const { rows } = await pool.query(
    `SELECT p.id, p.name, p.description, p.owner_id, p.created_at, p.updated_at,
            tm.role as member_role
     FROM projects p
     LEFT JOIN team_members tm ON tm.project_id = p.id AND tm.user_id = $1
     WHERE p.owner_id = $1 OR tm.user_id IS NOT NULL
     ORDER BY p.created_at DESC`,
    [userId]
  );
  return rows;
}

async function getProject(projectId, userId) {
  const { rows } = await pool.query(
    `SELECT p.id, p.name, p.description, p.owner_id, p.created_at, p.updated_at,
            tm.role as member_role
     FROM projects p
     LEFT JOIN team_members tm ON tm.project_id = p.id AND tm.user_id = $2
     WHERE p.id = $1 AND (p.owner_id = $2 OR tm.user_id IS NOT NULL)`,
    [projectId, userId]
  );
  if (rows.length === 0) return null;
  const project = rows[0];
  // Load all team members for this project
  const members = await listTeamMembers(projectId);
  project.team_members = members;
  return project;
}

async function createProject({ name, description, ownerId }) {
  const { rows } = await pool.query(
    `INSERT INTO projects (name, description, owner_id)
     VALUES ($1, $2, $3)
     RETURNING id, name, description, owner_id, created_at, updated_at`,
    [name, description, ownerId]
  );
  const project = rows[0];
  await pool.query(
    `INSERT INTO team_members (project_id, user_id, role)
     VALUES ($1, $2, 'owner')`,
    [project.id, ownerId]
  );
  return { ...project, member_role: 'owner' };
}

async function updateProject(projectId, userId, { name, description }) {
  const { rows } = await pool.query(
    `UPDATE projects
     SET name = COALESCE($1, name),
         description = COALESCE($2, description),
         updated_at = NOW()
     WHERE id = $3 AND owner_id = $4
     RETURNING id, name, description, owner_id, created_at, updated_at`,
    [name, description, projectId, userId]
  );
  return rows[0];
}

async function deleteProject(projectId, userId) {
  const { rows } = await pool.query(
    'DELETE FROM projects WHERE id = $1 AND owner_id = $2 RETURNING id',
    [projectId, userId]
  );
  return rows[0];
}

async function addTeamMember(projectId, userId, role = 'member') {
  const { rows } = await pool.query(
    `INSERT INTO team_members (project_id, user_id, role)
     VALUES ($1, $2, $3)
     ON CONFLICT (project_id, user_id) DO UPDATE SET role = EXCLUDED.role
     RETURNING id, project_id, user_id, role, created_at`,
    [projectId, userId, role]
  );
  return rows[0];
}

async function listTeamMembers(projectId) {
  const { rows } = await pool.query(
    `SELECT tm.id, tm.project_id, tm.user_id, tm.role, tm.created_at,
            u.email, u.name, u.avatar_url
     FROM team_members tm
     JOIN users u ON u.id = tm.user_id
     WHERE tm.project_id = $1
     ORDER BY tm.created_at`,
    [projectId]
  );
  return rows;
}

async function removeTeamMember(projectId, userId) {
  await pool.query(
    'DELETE FROM team_members WHERE project_id = $1 AND user_id = $2',
    [projectId, userId]
  );
  return { projectId, userId };
}

async function canAccessProject(projectId, userId) {
  const project = await getProject(projectId, userId);
  return !!project;
}

module.exports = {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  addTeamMember,
  listTeamMembers,
  removeTeamMember,
  canAccessProject,
};
