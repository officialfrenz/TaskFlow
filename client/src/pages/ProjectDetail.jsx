import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWebSocket } from '../context/WebSocketContext';
import {
  getProject,
  updateProject,
  deleteProject,
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  getTaskStats,
} from '../api';

const STATUS_ORDER = ['todo', 'in_progress', 'done'];
const STATUS_LABEL = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };

export default function ProjectDetail() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({ total: 0, byStatus: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Task create form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskStatus, setTaskStatus] = useState('todo');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);

  // WebSocket
  const { connected, subscribe, unsubscribe, sendTyping, addListener } = useWebSocket();
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [presenceNotifications, setPresenceNotifications] = useState([]);

  // Team add form
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('member');
  const [addingMember, setAddingMember] = useState(false);

  // Project edit state
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    loadData();
  }, [projectId]);

  const loadData = async () => {
    try {
      const [pRes, tRes, sRes] = await Promise.all([
        getProject(projectId),
        listTasks(projectId),
        getTaskStats(projectId),
      ]);
      setProject(pRes.data.project);
      setTasks(tRes.data.tasks || []);
      setStats(sRes.data.stats || { total: 0, byStatus: {} });
      setEditName(pRes.data.project.name || '');
      setEditDesc(pRes.data.project.description || '');
    } catch (err) {
      setError('Failed to load project');
    } finally {
      setLoading(false);
    }
  };

  // WebSocket subscription + real-time listeners
  useEffect(() => {
    if (!connected) return;
    subscribe(projectId);

    const unsubscribeTaskCreated = addListener('task_created', (data) => {
      if (data.projectId !== projectId) return;
      setTasks((prev) => [...prev, data.task]);
    });

    const unsubscribeTaskUpdated = addListener('task_updated', (data) => {
      if (data.projectId !== projectId) return;
      setTasks((prev) =>
        prev.map((t) => (t.id === data.task.id ? data.task : t))
      );
    });

    const unsubscribeTaskDeleted = addListener('task_deleted', (data) => {
      if (data.projectId !== projectId) return;
      setTasks((prev) => prev.filter((t) => t.id !== data.taskId));
    });

    const unsubscribePresence = addListener('presence', (data) => {
      if (data.projectId !== projectId) return;
      setOnlineUsers(data.onlineUsers || []);
      if (data.event === 'user_online') {
        setPresenceNotifications((prev) => [
          ...prev,
          `${data.user.name || data.user.email} is online`,
        ]);
      } else if (data.event === 'user_offline') {
        setPresenceNotifications((prev) => [
          ...prev,
          `${data.user.name || data.user.email} went offline`,
        ]);
      }
    });

    const unsubscribeTyping = addListener('typing', (data) => {
      if (data.projectId !== projectId) return;
      setPresenceNotifications((prev) => [
        ...prev,
        `${data.user.name || data.user.email} is typing on a task`,
      ]);
    });

    return () => {
      unsubscribe(projectId);
      unsubscribeTaskCreated();
      unsubscribeTaskUpdated();
      unsubscribeTaskDeleted();
      unsubscribePresence();
      unsubscribeTyping();
    };
  }, [connected, projectId, subscribe, unsubscribe, addListener]);

  const handleDeleteProject = async () => {
    if (!window.confirm('Delete this project and all its tasks?')) return;
    try {
      await deleteProject(projectId);
      navigate('/projects');
    } catch (err) {
      setError('Delete failed');
    }
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    try {
      const { data } = await updateProject(projectId, { name: editName, description: editDesc });
      setProject(data.project);
      setEditing(false);
    } catch (err) {
      setError('Update failed');
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setError('');
    setCreatingTask(true);
    try {
      await createTask(projectId, {
        title: taskTitle,
        description: taskDesc,
        status: taskStatus,
        assignee_id: taskAssignee || null,
        due_date: taskDue || null,
      });
      setTaskTitle('');
      setTaskDesc('');
      setTaskStatus('todo');
      setTaskAssignee('');
      setTaskDue('');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Create task failed');
    } finally {
      setCreatingTask(false);
    }
  };

  const handleToggleStatus = async (task, newStatus) => {
    try {
      await updateTask(task.id, projectId, { status: newStatus });
      await loadData();
    } catch (err) {
      setError('Status update failed');
    }
  };

  const handleDeleteTask = async (id) => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await deleteTask(projectId, id);
      await loadData();
    } catch (err) {
      setError('Delete failed');
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setError('');
    setAddingMember(true);
    try {
      const res = await fetch(`/projects/${projectId}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: memberEmail, role: memberRole }),
      });
      if (!res.ok) throw new Error('Add member failed');
      setMemberEmail('');
      setMemberRole('member');
      await loadData();
    } catch (err) {
      setError(err.message || 'Add member failed');
    } finally {
      setAddingMember(false);
    }
  };

  const tasksByStatus = {};
  STATUS_ORDER.forEach((s) => { tasksByStatus[s] = tasks.filter((t) => t.status === s); });

  if (loading) return <div style={styles.loading}>Loading project…</div>;
  if (!project) return <div style={styles.empty}>Project not found.</div>;

  return (
    <div style={styles.page}>
      <nav style={styles.nav}>
        <Link to="/projects" style={styles.brand}>TaskFlow</Link>
        <div style={styles.navRight}>
          <span style={styles.user}>{user?.email}</span>
          <button onClick={() => {}} style={styles.logoutBtn}>Sign out</button>
        </div>
      </nav>
      <main style={styles.main}>
        <div style={styles.header}>
          <div>
            <h1>{project.name}</h1>
            {project.description && <p style={styles.desc}>{project.description}</p>}
          </div>
          <div style={styles.actions}>
            {error && <div style={styles.error}>{error}</div>}
            <button onClick={() => navigate('/projects')} style={styles.secondaryBtn}>Back</button>
            <button onClick={() => handleDeleteProject()} style={styles.deleteBtn}>Delete project</button>
          </div>
        </div>

        {/* Project edit form */}
        {!editing && (
          <button onClick={() => setEditing(true)} style={styles.editBtn}>Edit project</button>
        )}
        {editing && (
          <form onSubmit={handleSaveProject} style={styles.editForm}>
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Project name"
              style={styles.input}
            />
            <input
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              placeholder="Description"
              style={styles.input}
            />
            <button type="submit" style={styles.saveBtn}>Save</button>
            <button type="button" onClick={() => setEditing(false)} style={styles.cancelBtn}>Cancel</button>
          </form>
        )}

        {/* Stats */}
        <div style={styles.statsRow}>
          <div style={styles.statCard}>
            <div style={styles.statValue}>{stats.total}</div>
            <div style={styles.statLabel}>Total tasks</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statValue}>{stats.byStatus.done || 0}</div>
            <div style={styles.statLabel}>Completed</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statValue}>{stats.byStatus.in_progress || 0}</div>
            <div style={styles.statLabel}>In progress</div>
          </div>
        </div>

        {/* Task board */}
        <div style={styles.boardHeader}>
          <h2>Tasks</h2>
          <button onClick={() => {}} style={styles.refreshBtn}>Refresh</button>
        </div>
        <div style={styles.board}>
          {STATUS_ORDER.map((status) => (
            <div key={status} style={styles.column}>
              <div style={styles.columnHeader}>
                <h3 style={styles.columnTitle}>{STATUS_LABEL[status]}</h3>
                <span style={styles.columnCount}>{tasksByStatus[status]?.length || 0}</span>
              </div>
              <div style={styles.columnBody}>
                {tasksByStatus[status]?.length === 0 ? (
                  <div style={styles.emptyCol}>No tasks</div>
                ) : (
                  tasksByStatus[status].map((task) => (
                    <div key={task.id} style={styles.taskCard}>
                      <div style={styles.taskTitle}>{task.title}</div>
                      {task.description && <div style={styles.taskDesc}>{task.description}</div>}
                      <div style={styles.taskMeta}>
                        {task.assignee_name && (
                          <span style={styles.assignee}>{task.assignee_name}</span>
                        )}
                        {task.due_date && (
                          <span style={styles.due}>{new Date(task.due_date).toLocaleDateString()}</span>
                        )}
                      </div>
                      <div style={styles.taskActions}>
                        <button
                          onClick={() => handleToggleStatus(task, status === 'done' ? 'todo' : 'done')}
                          style={styles.toggleBtn}
                        >
                          {status === 'done' ? 'Reopen' : 'Done'}
                        </button>
                        <button onClick={() => handleDeleteTask(task.id)} style={styles.deleteTaskBtn}>Delete</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Create task form */}
        <form onSubmit={handleCreateTask} style={styles.taskForm}>
          <h3>Add task</h3>
          <input
            required
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="Task title"
            style={styles.input}
          />
          <input
            value={taskDesc}
            onChange={(e) => setTaskDesc(e.target.value)}
            placeholder="Description (optional)"
            style={styles.input}
          />
          <select
            value={taskStatus}
            onChange={(e) => setTaskStatus(e.target.value)}
            style={styles.select}
          >
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Done</option>
          </select>
          <input
            value={taskAssignee}
            onChange={(e) => setTaskAssignee(e.target.value)}
            placeholder="Assignee user ID (optional)"
            style={styles.input}
          />
          <input
            type="date"
            value={taskDue}
            onChange={(e) => setTaskDue(e.target.value)}
            style={styles.input}
          />
          <button type="submit" disabled={creatingTask} style={styles.addTaskBtn}>
            {creatingTask ? 'Adding…' : 'Add task'}
          </button>
        </form>

        {/* Team members */}
        <div style={styles.section}>
          <h2>Team members</h2>
          <form onSubmit={handleAddMember} style={styles.memberForm}>
            <input
              required
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="Member email"
              style={styles.input}
            />
            <select
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value)}
              style={styles.select}
            >
              <option value="owner">Owner</option>
              <option value="admin">Admin</option>
              <option value="member">Member</option>
              <option value="viewer">Viewer</option>
            </select>
            <button type="submit" disabled={addingMember} style={styles.addMemberBtn}>
              {addingMember ? 'Adding…' : 'Add member'}
            </button>
          </form>
          <div style={styles.membersList}>
            {(project.team_members || []).map((m) => (
              <div key={m.user_id} style={styles.memberRow}>
                <span style={styles.memberName}>{m.email || m.user_id}</span>
                <span style={styles.memberRole}>{m.role}</span>
              </div>
            ))}
          </div>
          <div style={styles.onlineUsersSection}>
            <strong style={styles.onlineUsersTitle}>Online now:</strong>
            {onlineUsers.length === 0 ? (
              <span style={styles.onlineUsersNone}>None</span>
            ) : (
              onlineUsers.map((u) => (
                <span key={u.userId} style={styles.onlineUserBadge}>
                  {u.name || u.email}
                </span>
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', minHeight: '100vh', background: '#0f172a', color: '#f8fafc' },
  nav: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 32px',
    borderBottom: '1px solid #334155',
    background: '#1e293b',
  },
  brand: { fontSize: 20, fontWeight: 700, color: '#22d3ee', textDecoration: 'none' },
  navRight: { display: 'flex', alignItems: 'center', gap: 16 },
  user: { fontSize: 14, color: '#94a3b8' },
  logoutBtn: {
    padding: '6px 14px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: 'transparent',
    color: '#f8fafc',
    cursor: 'pointer',
    fontSize: 14,
  },
  main: { padding: 24, maxWidth: 1200, margin: '0 auto', flex: 1 },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 16 },
  headerDivFirstChild: { flex: 1 },
  h1: { fontSize: 28, margin: '0 0 8px', color: '#f8fafc' },
  desc: { color: '#94a3b8', margin: 0 },
  actions: { display: 'flex', gap: 10, alignItems: 'center' },
  error: {
    color: '#f87171',
    marginBottom: 12,
    fontSize: 14,
    background: '#450a0a',
    padding: 8,
    borderRadius: 6,
  },
  editBtn: {
    padding: '8px 16px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: 'transparent',
    color: '#22d3ee',
    cursor: 'pointer',
    fontSize: 14,
    marginBottom: 16,
  },
  editForm: {
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 10,
    padding: 16,
    marginBottom: 24,
    display: 'flex',
    gap: 10,
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    maxWidth: 600,
  },
  input: {
    padding: 10,
    borderRadius: 6,
    border: '1px solid #334155',
    background: '#0f172a',
    color: '#f8fafc',
    fontSize: 14,
    flex: 1,
    minWidth: 140,
  },
  saveBtn: {
    padding: '10px 18px',
    borderRadius: 6,
    border: 'none',
    background: '#22d3ee',
    color: '#0f172a',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: 14,
  },
  cancelBtn: {
    padding: '10px 18px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: 'transparent',
    color: '#f8fafc',
    cursor: 'pointer',
    fontSize: 14,
    marginLeft: 8,
  },
  secondaryBtn: {
    padding: '8px 16px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: 'transparent',
    color: '#22d3ee',
    cursor: 'pointer',
    fontSize: 14,
  },
  deleteBtn: {
    padding: '8px 16px',
    borderRadius: 6,
    border: '1px solid #475569',
    background: 'transparent',
    color: '#f87171',
    cursor: 'pointer',
    fontSize: 14,
  },
  statsRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: 16,
    marginBottom: 24,
  },
  statCard: {
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 10,
    padding: 16,
    textAlign: 'center',
  },
  statValue: { fontSize: 24, fontWeight: 700, color: '#22d3ee' },
  statLabel: { color: '#64748b', fontSize: 13 },
  boardHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  boardHeaderH2: { margin: 0, color: '#f8fafc' },
  refreshBtn: {
    padding: '6px 14px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: 'transparent',
    color: '#22d3ee',
    cursor: 'pointer',
    fontSize: 14,
  },
  board: {
    display: 'flex',
    gap: 16,
    overflowX: 'auto',
    marginBottom: 24,
    paddingBottom: 12,
  },
  column: {
    flex: '0 0 auto',
    width: 280,
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 10,
    display: 'flex',
    flexDirection: 'column',
    height: 420,
  },
  columnHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderBottom: '1px solid #334155',
    background: '#0f172a',
    borderRadius: '10px 10px 0 0',
  },
  columnTitle: { margin: 0, fontSize: 16, fontWeight: 700, color: '#f8fafc' },
  columnCount: { fontSize: 12, color: '#94a3b8', background: '#334155', padding: '2px 8px', borderRadius: 10 },
  columnBody: { flex: 1, padding: 12, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 },
  emptyCol: { color: '#64748b', fontSize: 13, padding: 8 },
  taskCard: {
    background: '#0f172a',
    border: '1px solid #334155',
    borderRadius: 8,
    padding: 12,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  taskTitle: { fontSize: 15, fontWeight: 700, color: '#f8fafc', margin: 0 },
  taskDesc: { fontSize: 13, color: '#94a3b8', margin: 0 },
  taskMeta: { display: 'flex', gap: 10, fontSize: 12, color: '#64748b' },
  assignee: { color: '#22d3ee' },
  due: { color: '#94a3b8' },
  taskActions: { marginTop: 8, display: 'flex', gap: 8 },
  toggleBtn: {
    flex: 1,
    padding: '6px 10px',
    borderRadius: 6,
    border: '1px solid #16a34a',
    background: 'transparent',
    color: '#34d399',
    cursor: 'pointer',
    fontSize: 12,
  },
  deleteTaskBtn: {
    padding: '6px 10px',
    borderRadius: 6,
    border: '1px solid #475569',
    background: 'transparent',
    color: '#f87171',
    cursor: 'pointer',
    fontSize: 12,
  },
  taskForm: {
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 10,
    padding: 16,
    marginBottom: 24,
    display: 'flex',
    gap: 10,
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    maxWidth: 900,
  },
  select: {
    padding: 10,
    borderRadius: 6,
    border: '1px solid #334155',
    background: '#0f172a',
    color: '#f8fafc',
    fontSize: 14,
    flex: 1,
    minWidth: 140,
  },
  addTaskBtn: {
    padding: '10px 18px',
    borderRadius: 6,
    border: 'none',
    background: '#22d3ee',
    color: '#0f172a',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: 14,
  },
  section: { marginBottom: 24 },
  sectionH2: { margin: '0 0 12px', color: '#f8fafc' },
  memberForm: {
    display: 'flex',
    gap: 10,
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  addMemberBtn: {
    padding: '10px 18px',
    borderRadius: 6,
    border: 'none',
    background: '#22d3ee',
    color: '#0f172a',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: 14,
  },
  membersList: { display: 'flex', flexDirection: 'column', gap: 8 },
  memberRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 12px',
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 8,
  },
  memberName: { color: '#f8fafc' },
  memberRole: {
    fontSize: 12,
    color: '#22d3ee',
    background: '#064e3b',
    padding: '2px 8px',
    borderRadius: 4,
    textTransform: 'uppercase',
  },
  loading: { padding: 40, color: '#94a3b8', textAlign: 'center' },
  empty: { padding: 40, color: '#94a3b8', textAlign: 'center' },
  onlineUsersSection: {
    marginTop: 12,
    padding: '10px 14px',
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 8,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  onlineUsersTitle: {
    fontSize: 12,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  onlineUsersNone: {
    fontSize: 13,
    color: '#94a3b8',
    fontStyle: 'italic',
  },
  onlineUserBadge: {
    fontSize: 13,
    color: '#22d3ee',
    background: '#064e3b',
    padding: '2px 8px',
    borderRadius: 4,
    textTransform: 'capitalize',
  },
};
