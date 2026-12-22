const taskService = require('../services/taskService');
const projectService = require('../services/projectService');
const { broadcastToProject } = require('../ws/wsServer');
const { hasProjectPermission, canModifyTask } = require('../services/rbacService');
const asyncHandler = require('../utils/asyncHandler');

const listTasks = asyncHandler(async (req, res) => {
  const tasks = await taskService.listTasks(req.params.projectId, req.user.id);
  res.json({ tasks });
});

const getTask = asyncHandler(async (req, res) => {
  const task = await taskService.getTask(req.params.id, req.params.projectId);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  res.json({ task });
});

const createTask = asyncHandler(async (req, res) => {
  const { title, description, status, assignee_id, due_date } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });

  const project = await projectService.getProject(req.params.projectId, req.user.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const memberRole = project.member_role;
  if (!hasProjectPermission(memberRole, 'create_task')) {
    return res.status(403).json({ error: 'Insufficient permission to create tasks' });
  }

  const task = await taskService.createTask(req.params.projectId, {
    title, description, status, assignee_id, due_date,
  });
  broadcastToProject(req.params.projectId, {
    type: 'task_created',
    task,
    projectId: req.params.projectId,
    user: { id: req.user.id, email: req.user.email, name: req.user.name },
  }, req.user.id);
  res.status(201).json({ task });
});

const updateTask = asyncHandler(async (req, res) => {
  const project = await projectService.getProject(req.params.projectId, req.user.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const memberRole = project.member_role;
  const task = await taskService.getTask(req.params.id, req.params.projectId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  if (!canModifyTask(memberRole, req.user.id, task.assignee_id, 'update')) {
    return res.status(403).json({ error: 'You can only modify tasks assigned to you' });
  }

  const updated = await taskService.updateTask(req.params.id, req.params.projectId, req.body);
  if (!updated) return res.status(404).json({ error: 'Task not found' });
  broadcastToProject(req.params.projectId, {
    type: 'task_updated',
    task: updated,
    projectId: req.params.projectId,
    user: { id: req.user.id, email: req.user.email, name: req.user.name },
  }, req.user.id);
  res.json({ task: updated });
});

const deleteTask = asyncHandler(async (req, res) => {
  const project = await projectService.getProject(req.params.projectId, req.user.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const memberRole = project.member_role;
  const task = await taskService.getTask(req.params.id, req.params.projectId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  if (!canModifyTask(memberRole, req.user.id, task.assignee_id, 'delete')) {
    return res.status(403).json({ error: 'You can only delete tasks assigned to you' });
  }

  const deleted = await taskService.deleteTask(req.params.id, req.params.projectId);
  if (!deleted) return res.status(404).json({ error: 'Task not found' });
  broadcastToProject(req.params.projectId, {
    type: 'task_deleted',
    taskId: req.params.id,
    projectId: req.params.projectId,
    user: { id: req.user.id, email: req.user.email, name: req.user.name },
  }, req.user.id);
  res.json({ message: 'Task deleted' });
});

const getTaskStats = asyncHandler(async (req, res) => {
  const stats = await taskService.taskStats(req.params.projectId);
  res.json({ stats });
});

module.exports = {
  listTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask,
  getTaskStats,
};
