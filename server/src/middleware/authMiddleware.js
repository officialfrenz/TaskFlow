const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const redis = require('../config/redis');

async function authenticate(req, res, next) {
  try {
    const token =
      req.cookies.access_token ||
      (req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer ') &&
        req.headers.authorization.split(' ')[1]);

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const blacklisted = await redis.get(`blacklist:${token}`);
    if (blacklisted) {
      return res.status(401).json({ error: 'Token revoked' });
    }

    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const { rows } = await pool.query(
      `SELECT id, email, name, role, avatar_url, is_verified
       FROM users WHERE id = $1`,
      [decoded.userId]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = rows[0];
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient role' });
    }
    next();
  };
}

module.exports = { authenticate, authorize };
