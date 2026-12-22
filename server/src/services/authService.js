const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const redis = require('../config/redis');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require('./tokenService');

async function createUser({ email, password, name }) {
  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [
    email,
  ]);
  if (existing.rows.length) {
    const err = new Error('Email already registered');
    err.status = 409;
    throw err;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, name)
     VALUES ($1, $2, $3)
     RETURNING id, email, name, role, avatar_url, is_verified`,
    [email, passwordHash, name]
  );
  return rows[0];
}

async function findUserByEmail(email) {
  const { rows } = await pool.query(
    `SELECT id, email, password_hash, name, role, avatar_url, is_verified
     FROM users WHERE email = $1`,
    [email]
  );
  return rows[0];
}

async function findUserById(userId) {
  const { rows } = await pool.query(
    `SELECT id, email, name, role, avatar_url, is_verified
     FROM users WHERE id = $1`,
    [userId]
  );
  return rows[0];
}

async function verifyPassword(plainPassword, hash) {
  return bcrypt.compare(plainPassword, hash);
}

async function issueTokens(userId, res) {
  const accessToken = signAccessToken(userId);
  const refreshToken = signRefreshToken(userId);

  const refreshPayload = verifyRefreshToken(refreshToken);
  await pool.query(
    `INSERT INTO refresh_tokens (user_id, token, expires_at)
     VALUES ($1, $2, to_timestamp($3))`,
    [userId, refreshToken, refreshPayload.exp]
  );

  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000,
  });
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return { accessToken, refreshToken };
}

async function revokeTokens(res) {
  res.clearCookie('access_token');
  res.clearCookie('refresh_token');
}

module.exports = {
  createUser,
  findUserByEmail,
  findUserById,
  verifyPassword,
  issueTokens,
  revokeTokens,
};
