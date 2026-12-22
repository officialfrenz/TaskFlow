import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login({ email, password });
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h2>Login</h2>
        {error && <div style={styles.error}>{error}</div>}
        <form onSubmit={handleSubmit} style={styles.form}>
          <label>Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={styles.input}
          />
          <label>Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.input}
          />
          <button type="submit" disabled={loading} style={styles.button}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <p style={styles.link}>
          Don't have an account? <Link to="/register">Register</Link>
        </p>
        <p style={styles.link}>
          <Link to="/forgot-password">Forgot password?</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0f172a',
    padding: 24,
  },
  card: {
    width: 100,
    maxWidth: 400,
    background: '#1e293b',
    padding: 32,
    borderRadius: 12,
    border: '1px solid #334155',
    color: '#f8fafc',
  },
  h2: { margin: '0 0 20px', fontSize: 24, color: '#22d3ee' },
  error: {
    color: '#f87171',
    marginBottom: 16,
    fontSize: 14,
    background: '#450a0a',
    padding: 8,
    borderRadius: 6,
  },
  form: { display: 'flex', flexDirection: 'column', gap: 14 },
  label: { fontSize: 14, color: '#94a3b8', marginBottom: 4, display: 'block' },
  input: {
    padding: 10,
    borderRadius: 6,
    border: '1px solid #334155',
    background: '#0f172a',
    color: '#f8fafc',
    fontSize: 14,
  },
  button: {
    padding: 10,
    borderRadius: 6,
    border: 'none',
    background: '#22d3ee',
    color: '#0f172a',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: 14,
  },
  link: { marginTop: 14, fontSize: 14, color: '#94a3b8', textAlign: 'center' },
};
