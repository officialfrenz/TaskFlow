const {
  createUser,
  findUserByEmail,
  findUserById,
  verifyPassword,
  issueTokens,
  revokeTokens,
} = require('../services/authService');
const { signAccessToken } = require('../services/tokenService');
const asyncHandler = require('../utils/asyncHandler');

const register = asyncHandler(async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const user = await createUser({ email, password, name });
  await issueTokens(user.id, res);
  res.status(201).json({ user, message: 'Registered successfully' });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const user = await findUserByEmail(email);
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  await issueTokens(user.id, res);
  res.json({ user, message: 'Logged in successfully' });
});

const logout = asyncHandler(async (req, res) => {
  const token = req.cookies.access_token;
  if (token) {
    await redis.set(`blacklist:${token}`, '1', 'EX', 15 * 60);
  }
  await revokeTokens(res);
  res.json({ message: 'Logged out' });
});

const refresh = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies.refresh_token;
  if (!refreshToken) {
    return res.status(401).json({ error: 'Refresh token required' });
  }
  const { rows } = await pool.query(
    'SELECT id FROM refresh_tokens WHERE token = $1 AND expires_at > now()',
    [refreshToken]
  );
  if (rows.length === 0) {
    return res.status(401).json({ error: 'Refresh token invalid or expired' });
  }
  const userId = jwt.decode(refreshToken).userId;
  await issueTokens(userId, res);
  res.json({ message: 'Tokens refreshed' });
});

const me = asyncHandler(async (req, res) => {
  const user = await findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

const wsToken = asyncHandler(async (req, res) => {
  const token = req.cookies.access_token;
  if (!token) return res.status(401).json({ error: 'No access token' });
  res.json({ token });
});

const pool = require('../config/db').pool;
const jwt = require('jsonwebtoken');
const redis = require('../config/redis');

module.exports = { register, login, logout, refresh, me, wsToken };
