require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const passport = require('passport');

const { pool } = require('./config/db');
const redis = require('./config/redis');
const { setupWebSocket } = require('./ws/wsServer');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const oauthRoutes = require('./routes/oauthRoutes');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const jobRoutes = require('./routes/jobRoutes');
require('./config/passport');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(morgan('dev'));
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'taskflow-api', phase: '5-jobs' });
});

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/oauth', oauthRoutes);
app.use('/projects', projectRoutes);
app.use('/projects/:projectId/tasks', taskRoutes);
app.use('/jobs', jobRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Internal Server Error' });
});

const server = http.createServer(app);
setupWebSocket(server);

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('[db] postgres reachable');
    await redis.connect();
    console.log('[redis] connected');
    server.listen(PORT, () => console.log(`[api + ws] listening on :${PORT}`));
  } catch (err) {
    console.error('[startup] failed', err);
    process.exit(1);
  }
}

start();

module.exports = app;
