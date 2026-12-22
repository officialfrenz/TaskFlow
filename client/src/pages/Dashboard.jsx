import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { listProjects } from '../api';

export default function Dashboard() {
  const { user, loading, logout } = useAuth();
  const [projects, setProjects] = useState([]);
  const [statsLoading, setStatsLoading] = useState(false);

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    setStatsLoading(true);
    try {
      const { data } = await listProjects();
      setProjects(data.projects || []);
    } catch (err) {
      setProjects([]);
    } finally {
      setStatsLoading(false);
    }
  };

  const totalTasks = projects.reduce((sum, p) => sum + (p.task_count || 0), 0);
  const totalMembers = projects.reduce((sum, p) => sum + (p.member_count || 0), 0);

  if (loading) return null;

  return (
    <div style={styles.page}>
      <nav style={styles.nav}>
        <span style={styles.brand}>TaskFlow</span>
        <div style={styles.user}>
          <span>{user?.name || user?.email}</span>
          <span style={styles.role}>({user?.role})</span>
          <button onClick={logout} style={styles.logoutBtn}>Sign out</button>
        </div>
      </nav>
      <main style={styles.main}>
        <h1>Welcome to TaskFlow</h1>
        <p>Phase 2 — Core project management is live. You are signed in as <b>{user?.email}</b>.</p>
        <div style={styles.actions}>
          <Link to="/projects" style={styles.primaryBtn}>View all projects</Link>
          <Link to="/projects" style={styles.secondaryBtn}>Create new project</Link>
        </div>
        <div style={styles.grid}>
          <div style={styles.stat}>
            <div style={styles.statValue}>{projects.length}</div>
            <div style={styles.statLabel}>Projects</div>
          </div>
          <div style={styles.stat}>
            <div style={styles.statValue}>{totalTasks}</div>
            <div style={styles.statLabel}>Tasks</div>
          </div>
          <div style={styles.stat}>
            <div style={styles.statValue}>{totalMembers}</div>
            <div style={styles.statLabel}>Team members</div>
          </div>
        </div>
        {projects.length > 0 ? (
          <>
            <h2 style={styles.sectionTitle}>Recent projects</h2>
            <div style={styles.projectsList}>
              {projects.slice(0, 5).map((p) => (
                <div key={p.id} style={styles.projectRow}>
                  <Link to={`/projects/${p.id}`} style={styles.projectLink}>{p.name}</Link>
                  <span style={styles.role}>{p.member_role || 'owner'}</span>
                </div>
              ))}
            </div>
            {projects.length > 5 && (
              <p style={styles.more}>
                <Link to="/projects" style={styles.moreLink}>
                  And {projects.length - 5} more…
                </Link>
              </p>
            )}
          </>
        ) : (
          <p style={styles.empty}>
            No projects yet. <Link to="/projects" style={styles.link}>Create your first project</Link>.
          </p>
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
  brand: { fontSize: 20, fontWeight: 700, color: '#22d3ee' },
  user: { display: 'flex', alignItems: 'center', gap: 16 },
  role: { fontSize: 12, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' },
  logoutBtn: {
    padding: '6px 14px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: 'transparent',
    color: '#f8fafc',
    cursor: 'pointer',
    fontSize: 14,
  },
  main: { padding: 32, maxWidth: 900, margin: '0 auto', flex: 1 },
  h1: { fontSize: 32, margin: '0 0 12px', color: '#f8fafc' },
  p: { color: '#94a3b8', lineHeight: 1.6, marginBottom: 24 },
  actions: { display: 'flex', gap: 12, marginBottom: 32, flexWrap: 'wrap' },
  primaryBtn: {
    padding: '10px 20px',
    borderRadius: 6,
    border: 'none',
    background: '#22d3ee',
    color: '#0f172a',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: 14,
    textDecoration: 'none',
  },
  secondaryBtn: {
    padding: '10px 20px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: 'transparent',
    color: '#f8fafc',
    cursor: 'pointer',
    fontSize: 14,
    textDecoration: 'none',
  },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 32 },
  stat: {
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 10,
    padding: 16,
    textAlign: 'center',
  },
  statValue: { fontSize: 28, fontWeight: 700, color: '#22d3ee' },
  statLabel: { color: '#64748b', fontSize: 13, marginTop: 6 },
  sectionTitle: { fontSize: 18, color: '#f8fafc', margin: '0 0 12px' },
  projectsList: { display: 'flex', flexDirection: 'column', gap: 8 },
  projectRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 14px',
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: 8,
  },
  projectLink: { color: '#22d3ee', textDecoration: 'none', fontWeight: 600 },
  more: { color: '#64748b', fontSize: 14, marginTop: 12 },
  moreLink: { color: '#22d3ee', textDecoration: 'none' },
  empty: { color: '#64748b', fontSize: 14 },
  link: { color: '#22d3ee', textDecoration: 'none', fontWeight: 600 },
};
