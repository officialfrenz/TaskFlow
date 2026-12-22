import { useState, useEffect } from 'react';
import { useNavigate, Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  listProjects,
  createProject,
  deleteProject,
} from '../api';

export default function Projects() {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      const { data } = await listProjects();
      setProjects(data.projects || []);
    } catch (err) {
      setError('Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      await createProject({ name, description });
      setName('');
      setDescription('');
      await loadProjects();
    } catch (err) {
      setError(err.response?.data?.error || 'Create failed');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this project?')) return;
    try {
      await deleteProject(id);
      await loadProjects();
    } catch (err) {
      setError('Delete failed');
    }
  };

  if (loading) return <div style={styles.loading}>Loading projects…</div>;

  return (
    <div style={styles.page}>
      <nav style={styles.nav}>
        <Link to="/" style={styles.brand}>TaskFlow</Link>
        <div style={styles.navRight}>
          <span style={styles.user}>{user?.email}</span>
          <button onClick={() => {}} style={styles.logoutBtn}>Sign out</button>
        </div>
      </nav>
      <main style={styles.main}>
        <div style={styles.header}>
          <h1>Projects</h1>
          <Link to="/dashboard" style={styles.backBtn}>&larr; Dashboard</Link>
        </div>
        {error && <div style={styles.error}>{error}</div>}
        <form onSubmit={handleCreate} style={styles.createForm}>
          <h3>Create project</h3>
          <input
            placeholder="Project name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={styles.input}
          />
          <input
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={styles.input}
          />
          <button type="submit" disabled={creating} style={styles.createBtn}>
            {creating ? 'Creating…' : 'Create project'}
          </button>
        </form>
        <div style={styles.listHeader}>
          <h2>Your projects</h2>
        </div>
        {projects.length === 0 ? (
          <p style={styles.empty}>No projects yet. Create one above.</p>
        ) : (
          <div style={styles.projectsGrid}>
            {projects.map((p) => (
              <div key={p.id} style={styles.projectCard}>
                <div style={styles.cardBody}>
                  <Link to={`/projects/${p.id}`} style={styles.cardTitle}>
                    {p.name}
                  </Link>
                  {p.description && (
                    <p style={styles.cardDesc}>{p.description}</p>
                  )}
                  <div style={styles.cardMeta}>
                    <span style={styles.role}>Role: {p.member_role || 'owner'}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(p.id)}
                  style={styles.deleteBtn}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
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
  main: { padding: 32, maxWidth: 1000, margin: '0 auto', flex: 1 },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  h1: { fontSize: 28, margin: '0 0 12px', color: '#f8fafc' },
  backBtn: {
    padding: '6px 14px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: 'transparent',
    color: '#22d3ee',
    cursor: 'pointer',
    fontSize: 14,
    textDecoration: 'none',
  },
  error: {
    color: '#f87171',
    marginBottom: 16,
    fontSize: 14,
    background: '#450a0a',
    padding: 8,
    borderRadius: 6,
  },
  createForm: {
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 10,
    padding: 20,
    marginBottom: 32,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    maxWidth: 500,
  },
  createFormH3: { margin: 0, fontSize: 18, color: '#22d3ee' },
  input: {
    padding: 10,
    borderRadius: 6,
    border: '1px solid #334155',
    background: '#0f172a',
    color: '#f8fafc',
    fontSize: 14,
  },
  createBtn: {
    padding: 10,
    borderRadius: 6,
    border: 'none',
    background: '#22d3ee',
    color: '#0f172a',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: 14,
  },
  listHeader: { marginBottom: 16 },
  listHeaderH2: { margin: 0, color: '#f8fafc' },
  empty: { color: '#64748b', fontSize: 14 },
  projectsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
    gap: 16,
  },
  projectCard: {
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 10,
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  cardBody: { display: 'flex', flexDirection: 'column', gap: 6 },
  cardTitle: { fontSize: 18, fontWeight: 700, color: '#f8fafc', textDecoration: 'none' },
  cardDesc: { fontSize: 14, color: '#94a3b8', margin: 0 },
  cardMeta: { display: 'flex', gap: 10 },
  role: { fontSize: 12, color: '#22d3ee', background: '#064e3b', padding: '2px 8px', borderRadius: 4, textTransform: 'uppercase' },
  deleteBtn: {
    alignSelf: 'flex-start',
    padding: '6px 12px',
    borderRadius: 6,
    border: '1px solid #475569',
    background: 'transparent',
    color: '#f87171',
    cursor: 'pointer',
    fontSize: 13,
  },
  loading: { padding: 40, color: '#94a3b8', textAlign: 'center' },
};
