const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const { pool } = require('../config/db');

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, email, name, role, avatar_url FROM users WHERE id = $1',
      [id]
    );
    done(null, rows[0] || null);
  } catch (err) {
    done(err);
  }
});

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: '/oauth/google/callback',
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        let { rows } = await pool.query(
          `SELECT u.id, u.email, u.name, u.role, u.avatar_url
           FROM oauth_accounts o
           JOIN users u ON u.id = o.user_id
           WHERE o.provider = 'google' AND o.provider_id = $1`,
          [profile.id]
        );
        let user = rows[0];
        if (!user) {
          const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
          const { rows: existing } = email
            ? await pool.query('SELECT id FROM users WHERE email = $1', [email])
            : [];
          if (existing.length) {
            user = { id: existing[0].id };
          } else {
            const { rows: inserted } = await pool.query(
              `INSERT INTO users (email, name, avatar_url)
               VALUES ($1, $2, $3) RETURNING id`,
              [email, profile.displayName, profile.photos && profile.photos[0] ? profile.photos[0].value : null]
            );
            user = { id: inserted[0].id };
          }
          await pool.query(
            `INSERT INTO oauth_accounts (user_id, provider, provider_id, provider_email, access_token, refresh_token)
             VALUES ($1, 'google', $2, $3, $4, $5)`,
            [user.id, profile.id, email, accessToken, refreshToken]
          );
        }
        done(null, user);
      } catch (err) {
        done(err);
      }
    }
  )
);
}

if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: '/oauth/github/callback',
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        let { rows } = await pool.query(
          `SELECT u.id, u.email, u.name, u.role, u.avatar_url
           FROM oauth_accounts o
           JOIN users u ON u.id = o.user_id
           WHERE o.provider = 'github' AND o.provider_id = $1`,
          [profile.id]
        );
        let user = rows[0];
        if (!user) {
          const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
          const { rows: existing } = email
            ? await pool.query('SELECT id FROM users WHERE email = $1', [email])
            : [];
          if (existing.length) {
            user = { id: existing[0].id };
          } else {
            const { rows: inserted } = await pool.query(
              `INSERT INTO users (email, name, avatar_url)
               VALUES ($1, $2, $3) RETURNING id`,
              [email, profile.displayName, profile.photos && profile.photos[0] ? profile.photos[0].value : null]
            );
            user = { id: inserted[0].id };
          }
          await pool.query(
            `INSERT INTO oauth_accounts (user_id, provider, provider_id, provider_email, access_token)
             VALUES ($1, 'github', $2, $3, $4)`,
            [user.id, profile.id, email, accessToken]
          );
        }
        done(null, user);
      } catch (err) {
        done(err);
      }
    }
  )
);
}

module.exports = passport;
