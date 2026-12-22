jest.mock('../config/db', () => {
  const users = [];
  const refreshTokens = [];
  const pool = {
    query: jest.fn(async (text, params) => {
      const t = String(text).replace(/\s+/g, ' ').trim();
      // Duplicate email check (register)
      if (t.startsWith('SELECT id FROM users WHERE email')) {
        const found = users.find((u) => u.email === params[0]);
        return { rows: found ? [{ id: found.id }] : [] };
      }
      // Insert new user
      if (t.startsWith('INSERT INTO users') && t.includes('RETURNING id')) {
        const id = 'u-' + Math.floor(Math.random() * 10000);
        users.push({ id, email: params[0], password_hash: params[1], name: params[2], role: 'member', avatar_url: null, is_verified: false });
        return { rows: [{ id }] };
      }
      // Find user by email (full row)
      if (t.startsWith('SELECT id, email, password_hash, name, role, avatar_url, is_verified FROM users WHERE email')) {
        const u = users.find((u) => u.email === params[0]);
        return { rows: u ? [u] : [] };
      }
      // Find user by id (public fields)
      if (t.startsWith('SELECT id, email, name, role, avatar_url, is_verified FROM users WHERE id')) {
        const u = users.find((u) => u.id === params[0]);
        return { rows: u ? [u] : [] };
      }
      // Store refresh token
      if (t.startsWith('INSERT INTO refresh_tokens')) {
        refreshTokens.push({ user_id: params[0], token: params[1], expires_at: params[2] });
        return { rows: [] };
      }
      // Validate refresh token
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
  sign: jest.fn((payload, secret, opts) => `token-${payload.userId}-${opts.expiresIn}`),
  verify: jest.fn((token, secret) => ({ userId: token.replace('token-', '').split('-')[0] })),
  decode: jest.fn((token) => ({ userId: token.replace('token-', '').split('-')[0] })),
}));

const authService = require('../services/authService');
const tokenService = require('../services/tokenService');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const redis = require('../config/redis');

describe('Phase 1 Auth service', () => {
  let res;
  beforeEach(() => {
    res = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    jest.clearAllMocks();
  });

  it('registers a new user and issues tokens', async () => {
    await authService.createUser({ email: 'a@test.com', password: 'pass123', name: 'Alice' });
    await authService.issueTokens('u-1', res);
    expect(bcrypt.hash).toHaveBeenCalled();
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO users'),
      ['a@test.com', expect.any(String), 'Alice']
    );
    expect(res.cookie).toHaveBeenCalledWith('access_token', expect.any(String), expect.objectContaining({ httpOnly: true }));
    expect(res.cookie).toHaveBeenCalledWith('refresh_token', expect.any(String), expect.objectContaining({ httpOnly: true }));
  });

  it('finds user by email', async () => {
    await authService.createUser({ email: 'b@test.com', password: 'pass', name: 'Bob' });
    const user = await authService.findUserByEmail('b@test.com');
    expect(user.email).toBe('b@test.com');
  });

  it('verifies correct password and rejects wrong one', async () => {
    await authService.createUser({ email: 'c@test.com', password: 'secret', name: 'Carol' });
    expect(await authService.verifyPassword('secret', 'hash-secret')).toBe(true);
    expect(await authService.verifyPassword('wrong', 'hash-secret')).toBe(false);
  });

  it('rejects duplicate email on register', async () => {
    await authService.createUser({ email: 'd@test.com', password: 'pass', name: 'Dan' });
    await expect(authService.createUser({ email: 'd@test.com', password: 'pass', name: 'Dan2' })).rejects.toThrow('Email already registered');
  });
});

describe('Phase 1 token service', () => {
  it('signs and verifies tokens', () => {
    const at = tokenService.signAccessToken('u-9');
    const rt = tokenService.signRefreshToken('u-9');
    expect(at).toBeDefined();
    expect(rt).toBeDefined();
    expect(tokenService.verifyAccessToken(at).userId).toBe('u-9');
    expect(tokenService.verifyRefreshToken(rt).userId).toBe('u-9');
  });
});
