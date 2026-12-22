import { useState } from 'react';
import { Link } from 'react-router-dom';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch('/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) throw new Error('Request failed');
      setSent(true);
    } catch (err) {
      setError(err.message || 'Could not send reset email');
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        {!sent ? (
          <>
            <h2>Reset password</h2>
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
              <button type="submit" style={styles.button}>
                Send reset link
              </button>
            </form>
            <p style={styles.link}>
              <Link to="/login">Back to sign in</Link>
            </p>
          </>
        ) : (
          <>
            <h2 style={styles.success}>Reset link sent</h2>
            <p style={styles.muted}>
              Check your inbox (Mailhog at http://localhost:8025 in dev) and follow the link to set a new password.
            </p>
            <p style={styles.link}>
              <Link to="/login">Back to sign in</Link>
            </p>
          </>
        )}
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
  h2: { margin: '0 0 16px', fontSize: 24, color: '#22d3ee' },
  error: {
    color: '#f87171',
    marginBottom: 16,
    fontSize: 14,
    background: '#450a0a',
    padding: 8,
    borderRadius: 6,
  },
  success: { margin: '0 0 12px', fontSize: 24, color: '#34d399' },
  muted: { color: '#94a3b8', fontSize: 14, marginBottom: 20 },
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
  link: { marginTop: 16, fontSize: 14, color: '#94a3b8', textAlign: 'center' },
};
