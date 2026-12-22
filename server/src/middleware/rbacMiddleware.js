// TaskFlow Phase 4: RBAC Middleware
// Project-level and task-level access control for Express routes

const { hasProjectPermission, canModifyTask } = require('../services/rbacService');
const projectService = require('../services/projectService');
const taskService = require('../services/taskService');

// Middleware: check project-level permission before accessing a project
function requireProjectPermission(permission) {
  return async (req, res, next) => {
    try {
      const projectId = req.params.id || req.params.projectId;
      const userId = req.user.id;
      const userRole = req.user.role;

      // Super-admin bypass (system-level admin can access everything)
      if (userRole === 'owner' && permission !== 'delete_project') {
        // Still need to verify project exists
        const project = await projectService.getProject(projectId, userId);
        if (!project) return res.status(404).json({ error: 'Project not found' });
        req.project = project;
        req.memberRole = project.member_role;
        return next();
      }

      // Get user's role within this specific project
      const project = await projectService.getProject(projectId, userId);
      if (!project) return res.status(403).json({ error: 'Access denied to project' });

      const memberRole = project.member_role;

      if (!hasProjectPermission(memberRole, permission)) {
        return res.status(403).json({ error: `Insufficient permission: ${permission}` });
      }

      req.project = project;
      req.memberRole = memberRole;
      next();
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Permission check failed' });
    }
  };
}

// Middleware: check task-level permission before accessing/modifying a task
function requireTaskPermission(action) {
  return async (req, res, next) => {
    try {
      const projectId = req.params.projectId;
      const taskId = req.params.id;
      const userId = req.user.id;
      const userRole = req.user.role;

      const project = await projectService.getProject(projectId, userId);
      if (!project) return res.status(403).json({ error: 'Access denied to project' });

      const memberRole = project.member_role;

      // Check project-level permission first
      const projectPermMap = {
        create: 'create_task',
        update: 'update_any_task',
        delete: 'delete_any_task',
        read: 'read_project',
        status: 'change_task_status',
      };
      const projectPerm = projectPermMap[action];
      if (projectPerm && !hasProjectPermission(memberRole, projectPerm)) {
        return res.status(403).json({ error: `Insufficient project permission: ${projectPerm}` });
      }

      // For update/delete on existing tasks, check task-level ownership if not admin/owner
      if (action === 'update' || action === 'delete') {
        const task = await taskService.getTask(taskId, projectId);
        if (!task) return res.status(404).json({ error: 'Task not found' });
        if (!canModifyTask(memberRole, userId, task.assignee_id, action)) {
          return res.status(403).json({ error: 'You can only modify tasks assigned to you' });
        }
        req.task = task;
      }

      req.project = project;
      req.memberRole = memberRole;
      next();
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Task permission check failed' });
    }
  };
}

module.exports = {
  requireProjectPermission,
  requireTaskPermission,
};
