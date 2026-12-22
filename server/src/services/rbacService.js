// TaskFlow Phase 4: RBAC Service
// Role hierarchy: owner > admin > member > viewer

const ROLE_HIERARCHY = {
  owner: 4,
  admin: 3,
  member: 2,
  viewer: 1,
};

function roleLevel(role) {
  return ROLE_HIERARCHY[role] || 0;
}

function can(role, requiredRole) {
  return roleLevel(role) >= roleLevel(requiredRole);
}

// Project-level permissions
const PROJECT_PERMISSIONS = {
  // Can read the project and its tasks/members
  read_project: ['owner', 'admin', 'member', 'viewer'],
  // Can update project name/description
  update_project: ['owner', 'admin'],
  // Can delete the project
  delete_project: ['owner'],
  // Can add/remove team members
  manage_members: ['owner', 'admin'],
  // Can change a member's role
  change_member_role: ['owner'],
  // Can create tasks
  create_task: ['owner', 'admin', 'member'],
  // Can update any task
  update_any_task: ['owner', 'admin'],
  // Can delete any task
  delete_any_task: ['owner', 'admin'],
  // Can change task status
  change_task_status: ['owner', 'admin', 'member'],
};

function hasProjectPermission(userRole, permission) {
  const allowed = PROJECT_PERMISSIONS[permission];
  if (!allowed) return false;
  return allowed.includes(userRole);
}

// Task-level permissions: a member can only update/delete tasks they own (are assignee of)
// unless they have admin/owner role
function canModifyTask(userRole, userId, taskAssigneeId, action) {
  if (userRole === 'owner' || userRole === 'admin') return true;
  if (userRole === 'member') {
    if (action === 'update' || action === 'delete') {
      // Members can only modify tasks they are assigned to
      return userId === taskAssigneeId;
    }
    if (action === 'create') return true;
  }
  return false;
}

function getRoleLabel(role) {
  const labels = {
    owner: 'Owner',
    admin: 'Admin',
    member: 'Member',
    viewer: 'Viewer',
  };
  return labels[role] || role;
}

function getRoleColor(role) {
  const colors = {
    owner: '#dc2626',
    admin: '#2563eb',
    member: '#0891b2',
    viewer: '#64748b',
  };
  return colors[role] || '#64748b';
}

module.exports = {
  ROLE_HIERARCHY,
  roleLevel,
  can,
  hasProjectPermission,
  canModifyTask,
  getRoleLabel,
  getRoleColor,
  PROJECT_PERMISSIONS,
};
