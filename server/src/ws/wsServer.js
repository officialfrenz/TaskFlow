const { WebSocketServer } = require('ws');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const redis = require('../config/redis');

// Connected clients: Map<userId, { ws, userId, projects: Set<projectId> }>
const clients = new Map();
// Project rooms: Map<projectId, Set<userId>>
const projectRooms = new Map();

function verifyWsToken(token) {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
}

function broadcastToProject(projectId, payload, excludeUserId = null) {
  const userIds = projectRooms.get(projectId);
  if (!userIds) return;
  const message = JSON.stringify(payload);
  for (const userId of userIds) {
    if (excludeUserId && userId === excludeUserId) continue;
    const client = clients.get(userId);
    if (client && client.ws.readyState === 1) {
      client.ws.send(message);
    }
  }
}

function getOnlineUsers(projectId) {
  const userIds = projectRooms.get(projectId);
  if (!userIds) return [];
  const online = [];
  for (const userId of userIds) {
    const client = clients.get(userId);
    if (client && client.ws.readyState === 1) {
      online.push({ userId, name: client.user.name, email: client.user.email });
    }
  }
  return online;
}

function setupWebSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    let userId = null;
    let user = null;

    // Extract token from query string: /ws?token=<jwt>
    const url = new URL(req.url, `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token) {
      ws.close(1008, 'Authentication required');
      return;
    }

    try {
      const decoded = verifyWsToken(token);
      userId = decoded.userId;
    } catch (err) {
      ws.close(1008, 'Invalid or expired token');
      return;
    }

    // Load user from DB
    pool.query(
      'SELECT id, email, name, role, avatar_url FROM users WHERE id = $1',
      [userId]
    ).then(({ rows }) => {
      if (rows.length === 0) {
        ws.close(1008, 'User not found');
        return;
      }
      user = rows[0];

      // Register client
      clients.set(userId, { ws, userId, user, projects: new Set() });

      // Notify presence: user is online
      ws.send(JSON.stringify({
        type: 'connected',
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
      }));

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw);
          switch (msg.type) {
            case 'subscribe': {
              const { projectId } = msg;
              if (!projectId) break;
              // Verify access
              pool.query(
                `SELECT 1 FROM projects p
                 LEFT JOIN team_members tm ON tm.project_id = p.id AND tm.user_id = $2
                 WHERE p.id = $1 AND (p.owner_id = $2 OR tm.user_id IS NOT NULL)`,
                [projectId, userId]
              ).then(({ rows }) => {
                if (rows.length === 0) {
                  ws.send(JSON.stringify({ type: 'error', error: 'No access to project' }));
                  return;
                }
                const client = clients.get(userId);
                if (client) client.projects.add(projectId);
                if (!projectRooms.has(projectId)) projectRooms.set(projectId, new Set());
                projectRooms.get(projectId).add(userId);
                ws.send(JSON.stringify({
                  type: 'subscribed',
                  projectId,
                  onlineUsers: getOnlineUsers(projectId),
                }));
                // Broadcast presence to others in the room
                broadcastToProject(projectId, {
                  type: 'presence',
                  event: 'user_online',
                  user: { id: user.id, email: user.email, name: user.name },
                  projectId,
                  onlineUsers: getOnlineUsers(projectId),
                }, userId);
              }).catch(() => {
                ws.send(JSON.stringify({ type: 'error', error: 'Subscription failed' }));
              });
              break;
            }
            case 'unsubscribe': {
              const { projectId } = msg;
              if (!projectId) break;
              const client = clients.get(userId);
              if (client) client.projects.delete(projectId);
              const room = projectRooms.get(projectId);
              if (room) room.delete(userId);
              ws.send(JSON.stringify({ type: 'unsubscribed', projectId }));
              broadcastToProject(projectId, {
                type: 'presence',
                event: 'user_offline',
                user: { id: user.id, email: user.email, name: user.name },
                projectId,
                onlineUsers: getOnlineUsers(projectId),
              }, userId);
              break;
            }
            case 'typing': {
              const { projectId, taskId } = msg;
              if (!projectId || !taskId) break;
              broadcastToProject(projectId, {
                type: 'typing',
                user: { id: user.id, email: user.email, name: user.name },
                taskId,
                projectId,
              }, userId);
              break;
            }
            default:
              ws.send(JSON.stringify({ type: 'error', error: 'Unknown message type' }));
          }
        } catch (err) {
          ws.send(JSON.stringify({ type: 'error', error: 'Invalid message format' }));
        }
      });

      ws.on('close', () => {
        if (!userId) return;
        const client = clients.get(userId);
        if (client) {
          // Leave all project rooms
          for (const projectId of client.projects) {
            const room = projectRooms.get(projectId);
            if (room) {
              room.delete(userId);
              broadcastToProject(projectId, {
                type: 'presence',
                event: 'user_offline',
                user: { id: user.id, email: user.email, name: user.name },
                projectId,
                onlineUsers: getOnlineUsers(projectId),
              }, userId);
            }
          }
          clients.delete(userId);
        }
      });

      ws.on('error', () => {
        // ignore, handled by close
      });
    }).catch(() => {
      ws.close(1011, 'Internal error');
    });
  });

  return wss;
}

module.exports = { setupWebSocket, broadcastToProject, getOnlineUsers, clients, projectRooms };
