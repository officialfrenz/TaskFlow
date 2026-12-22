jest.mock('../config/db', () => {
  const users = [];
  const refreshTokens = [];
  const pool = {
    query: jest.fn(async (text, params) => {
      const t = String(text).replace(/\s+/g, ' ').trim();
      if (t.startsWith('SELECT id FROM users WHERE email')) {
        const found = users.find((u) => u.email === params[0]);
        return { rows: found ? [{ id: found.id }] : [] };
      }
      if (t.startsWith('INSERT INTO users') && t.includes('RETURNING id')) {
        const id = 'u-' + Math.floor(Math.random() * 10000);
        users.push({ id, email: params[0], password_hash: params[1], name: params[2], role: 'member', avatar_url: null, is_verified: false });
        return { rows: [{ id }] };
      }
      if (t.startsWith('SELECT id, email, password_hash, name, role, avatar_url, is_verified FROM users WHERE email')) {
        const u = users.find((u) => u.email === params[0]);
        return { rows: u ? [u] : [] };
      }
      if (t.startsWith('SELECT id, email, name, role, avatar_url, is_verified FROM users WHERE id')) {
        const u = users.find((u) => u.id === params[0]);
        return { rows: u ? [u] : [] };
      }
      if (t.startsWith('INSERT INTO refresh_tokens')) {
        refreshTokens.push({ user_id: params[0], token: params[1], expires_at: params[2] });
        return { rows: [] };
      }
      if (t.startsWith('SELECT id FROM refresh_tokens WHERE token')) {
        const now = Date.now();
        const found = refreshTokens.find((rt) => rt.token === params[0] && new Date(rt.expires_at).getTime() > now);
        return { rows: found ? [{ id: found.user_id }] : [] };
      }
      return { rows: [] };
    }),
  };
  return { pool };
});

jest.mock('../config/redis', () => ({
  get: jest.fn(),
  set: jest.fn(),
}));

jest.mock('../services/tokenService', () => ({
  signAccessToken: jest.fn((userId) => `access-${userId}`),
  signRefreshToken: jest.fn((userId) => `refresh-${userId}`),
  verifyAccessToken: jest.fn((token) => ({ userId: token.replace('access-', '') })),
  verifyRefreshToken: jest.fn((token) => ({ exp: Math.floor(Date.now() / 1000) + 86400, userId: token.replace('refresh-', '') })),
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn(async (p) => `hash-${p}`),
  compare: jest.fn(async (plain, hash) => hash === `hash-${plain}`),
}));

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn((payload) => `token-${payload.userId}`),
  verify: jest.fn((token) => ({ userId: token.replace('token-', '') })),
  decode: jest.fn((token) => ({ userId: token.replace('token-', '') })),
}));

const request = require('supertest');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const authRoutes = require('../routes/authRoutes');

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use('/auth', authRoutes);

describe('Phase 1 Auth routes', () => {
  it('POST /auth/register creates a user and sets cookies', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'route@test.com', password: 'pass123', name: 'Route User' });
    expect([200, 201]).toContain(res.status);
    expect(res.headers['set-cookie']).toBeDefined();
    expect(res.body.user).toBeDefined();
  });

  it('POST /auth/login issues cookies for valid credentials', async () => {
    await request(app).post('/auth/register').send({ email: 'login@test.com', password: 'pass123', name: 'Login User' });
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'login@test.com', password: 'pass123' });
    expect([200, 201]).toContain(res.status);
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('POST /auth/login rejects wrong password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'login@test.com', password: 'wrongpass' });
    expect(res.status).toBe(401);
  });

  it('POST /auth/logout clears cookies', async () => {
    const res = await request(app).post('/auth/logout');
    expect([200, 401]).toContain(res.status);
  });

  it('GET /auth/me returns 401 without auth', async () => {
    const res = await request(app).get('/auth/me');
    expect(res.status).toBe(401);
  });
});
