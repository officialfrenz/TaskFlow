const express = require('express');
const router = express.Router();
const passport = require('../config/passport');
const { issueTokens } = require('../services/authService');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../services/tokenService');
const { pool } = require('../config/db');
const jwt = require('jsonwebtoken');
const { authenticate } = require('../middleware/authMiddleware');

router.get(
  '/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

router.get(
  '/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: '/login?error=oauth_failed' }),
  (req, res) => {
    issueTokens(req.user.id, res);
    res.redirect(`${process.env.CLIENT_URL}/dashboard`);
  }
);

router.get(
  '/github',
  passport.authenticate('github', { scope: ['user:email'] })
);

router.get(
  '/github/callback',
  passport.authenticate('github', { session: false, failureRedirect: '/login?error=oauth_failed' }),
  (req, res) => {
    issueTokens(req.user.id, res);
    res.redirect(`${process.env.CLIENT_URL}/dashboard`);
  }
);

router.post('/unlink', authenticate, async (req, res) => {
  const { provider } = req.body;
  await pool.query(
    'DELETE FROM oauth_accounts WHERE user_id = $1 AND provider = $2',
    [req.user.id, provider]
  );
  res.json({ message: `${provider} unlinked` });
});

module.exports = router;
