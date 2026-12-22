const projectService = require('../services/projectService');
const { findUserByEmail } = require('../services/authService');
const { hasProjectPermission } = require('../services/rbacService');
const asyncHandler = require('../utils/asyncHandler');

const listProjects = asyncHandler(async (req, res) => {
  const projects = await projectService.listProjects(req.user.id);
  res.json({ projects });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await projectService.getProject(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json({ project });
});

const createProject = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required' });
  const project = await projectService.createProject({ name, description, ownerId: req.user.id });
  res.status(201).json({ project });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.getProject(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const memberRole = project.member_role;
  if (!hasProjectPermission(memberRole, 'update_project')) {
    return res.status(403).json({ error: 'Only owner or admin can update this project' });
  }

  const updated = await projectService.updateProject(req.params.id, req.user.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Project not found or not owner' });
  res.json({ project: updated });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await projectService.getProject(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const memberRole = project.member_role;
  if (!hasProjectPermission(memberRole, 'delete_project')) {
    return res.status(403).json({ error: 'Only the project owner can delete this project' });
  }

  const deleted = await projectService.deleteProject(req.params.id, req.user.id);
  if (!deleted) return res.status(404).json({ error: 'Project not found or not owner' });
  res.json({ message: 'Project deleted' });
});

const addMember = asyncHandler(async (req, res) => {
  const { email, role } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const project = await projectService.getProject(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const memberRole = project.member_role;
  if (!hasProjectPermission(memberRole, 'manage_members')) {
    return res.status(403).json({ error: 'Only owner or admin can add members' });
  }

  // Only owner can assign owner/admin roles
  if (role === 'owner' || role === 'admin') {
    if (memberRole !== 'owner') {
      return res.status(403).json({ error: 'Only the project owner can assign owner or admin roles' });
    }
  }

  const user = await findUserByEmail(email);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const member = await projectService.addTeamMember(req.params.id, user.id, role || 'member');
  res.status(201).json({ member });
});

const updateMemberRole = asyncHandler(async (req, res) => {
  const { userId, role } = req.body;
  if (!userId || !role) return res.status(400).json({ error: 'userId and role are required' });

  const project = await projectService.getProject(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const memberRole = project.member_role;
  if (!hasProjectPermission(memberRole, 'change_member_role')) {
    return res.status(403).json({ error: 'Only the project owner can change member roles' });
  }

  const updated = await projectService.addTeamMember(req.params.id, userId, role);
  res.json({ member: updated });
});

const removeMember = asyncHandler(async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId is required' });

  const project = await projectService.getProject(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const memberRole = project.member_role;
  if (!hasProjectPermission(memberRole, 'manage_members')) {
    return res.status(403).json({ error: 'Only owner or admin can remove members' });
  }

  // Owner cannot be removed
  if (project.owner_id === userId) {
    return res.status(403).json({ error: 'Cannot remove the project owner' });
  }

  await projectService.removeTeamMember(req.params.id, userId);
  res.json({ message: 'Member removed' });
});

module.exports = {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  addMember,
  updateMemberRole,
  removeMember,
};
