# TaskFlow — Team Project Manager

SaaS / Productivity · React + Node/Express + Postgres + Redis

## What's done

### Phase 1 — Auth (Weeks 1–2)
- Email/password registration & login
- JWT access + refresh tokens (httpOnly cookies, Redis-backed refresh store, access-token blacklist on logout)
- Password reset flow (token stored in Redis, dev mailer via Mailhog) — endpoint stubbed on frontend
- OAuth: Google & GitHub (Passport strategies wired; add `GOOGLE_*` / `GITHUB_*` env vars)
- Protected routes + role-based middleware (`owner`, `admin`, `member`, `viewer`)
- React frontend (Vite + React Router) with Login / Register / Forgot password / Dashboard

### Phase 2 — Core Project Management (Weeks 3–4)
- Projects: CRUD, list, detail view
- Tasks: CRUD with status (To Do / In Progress / Done), assignee, due date, Kanban board
- Team members: add/remove members with roles (owner, admin, member, viewer)
- Dashboard: project stats, recent projects, quick links
- Database schema: `projects`, `team_members`, `tasks` tables with indexes

## Prerequisites
- Node 18+
- Docker & Docker Compose (recommended for Postgres + Redis + Mailhog)

## Quick start

```bash
# 1. Clone the repository
git clone https://github.com/officialfrenz/TaskFlow.git
cd TaskFlow

# 2. Start the backend
cd TaskFlow/server
cp .env.example .env
npm install
npm run dev  # http://localhost:5000

# 3. Start the frontend (open a new terminal)
cd ~/TaskFlow/client
npm install
npm run dev  # http://localhost:5173
```

Open `http://localhost:5173` in your browser.
Register, log in, create a project, and manage tasks.

## Endpoints

### Auth
| Method | Path | Description |
|--------|------|-------------|
| POST | /auth/register | Register (email, password, name) |
| POST | /auth/login | Login (email, password) |
| POST | /auth/logout | Logout (blacklists access token) |
| POST | /auth/refresh | Rotate access token via refresh cookie |
| GET | /auth/me | Current user (requires auth) |
| GET | /oauth/google | Start Google OAuth |
| GET | /oauth/github | Start GitHub OAuth |

### Projects & Tasks
| Method | Path | Description |
|--------|------|-------------|
| GET | /projects | List projects (requires auth) |
| GET | /projects/:id | Get project with team members |
| POST | /projects | Create project |
| PUT | /projects/:id | Update project (owner only) |
| DELETE | /projects/:id | Delete project (owner only) |
| POST | /projects/:id/members | Add team member (owner only) |
| GET | /projects/:projectId/tasks | List tasks |
| GET | /projects/:projectId/tasks/stats | Task stats by status |
| GET | /projects/:projectId/tasks/:id | Get task |
| POST | /projects/:projectId/tasks | Create task |
| PUT | /projects/:projectId/tasks/:id | Update task |
| DELETE | /projects/:projectId/tasks/:id | Delete task |

### Users
| Method | Path | Description |
|--------|------|-------------|
| GET | /users/me | Authenticated profile |

### System
| Method | Path | Description |
|--------|------|-------------|
| GET | /health | Health check |

### Background Jobs
| Method | Path | Description |
|--------|------|-------------|
| POST | /jobs/email/welcome | Queue welcome email |
| POST | /jobs/email/task-assigned | Queue task-assigned email |
| POST | /jobs/email/task-completed | Queue task-completed email |
| POST | /jobs/cleanup/old-tasks | Queue cleanup of old completed tasks |
| POST | /jobs/cleanup/expired-resets | Queue cleanup of expired password resets |
| GET | /jobs/queues/:queueName/stats | Get queue statistics |
| GET | /jobs/dead-letter | List dead-letter jobs |
| POST | /jobs/dead-letter/:jobId/retry | Retry a dead-letter job |

## Testing

```bash
cd server
npm test
```

All tests use mocked Postgres/Redis (no Docker required for CI).

### Phase 3 — WebSockets / Real-Time Updates (Week 5)
- WebSocket server with JWT auth handshake (`/ws?token=<jwt>`)
- Project rooms: clients subscribe to a project and receive real-time task create/update/delete events
- Presence indicators: online/offline notifications per project
- Typing awareness broadcast to project room members
- Frontend: WebSocketContext, online-users display, live task board sync without refresh

### Phase 4 — RBAC / Role-Based Access Control (Week 5)
- Role hierarchy: owner > admin > member > viewer
- Project-level permissions: read, update, delete, manage members, change member roles
- Task-level permissions: create, update own tasks (member), update/delete any task (admin/owner)
- Owner cannot be removed from their own project
- Only owner can assign owner/admin roles to members
- Backend middleware enforces RBAC on every project/task route

### Phase 5 — Background Jobs / Task Queues (Week 6)
- Bull + Redis job queues: email notifications, cleanup, dead-letter handling
- Email jobs: welcome, task-assigned, task-completed (via Nodemailer + Mailhog/SMTP)
- Cleanup jobs: old completed tasks, expired password reset tokens
- Failed jobs: auto-retry (3 attempts, exponential backoff), dead-letter queue, manual retry endpoint
- Queue monitoring: stats per queue (waiting/active/completed/failed)
- Endpoints: `POST /jobs/email/*`, `POST /jobs/cleanup/*`, `GET /jobs/queues/:name/stats`, `GET /jobs/dead-letter`, `POST /jobs/dead-letter/:id/retry`

### Phase 6 — CI/CD (Week 7)
- GitHub Actions CI: Node.js setup, Postgres + Redis service containers, server tests, client build
- GitHub Actions CD: Docker multi-stage builds (server + client), Docker Hub push, staging/production deployment
- Dockerfiles: `server/Dockerfile`, `client/Dockerfile` + `client/nginx.conf`
- Lint scripts: `npm run lint` in both `server/` and `client/`

### Phase 7 — Automated Testing (Week 8)
- Unit/service tests: Auth service, token service, project service, task service, RBAC service, job service (mocked DB/Redis)
- Integration tests: Full API flow (auth → projects → tasks → jobs) with supertest
- E2E tests: Playwright — register/login/dashboard, project creation, task Kanban board
- Coverage thresholds: 50% branches/functions/lines/statements
- Test commands: `npm test` (server), `npm run test:e2e` (client, requires running servers)

## Testing

```bash
cd server
npm test           # Run all unit + integration tests
npm run test:ci    # Run tests in CI mode
npm run lint       # Syntax check all server files
cd ../client
npm run test:e2e   # Run Playwright E2E tests (servers must be running)
npm run lint       # Vite production build check
```

