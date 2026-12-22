import axios from 'axios';

const api = axios.create({
  baseURL: '/auth',
  withCredentials: true,
});

export const login = (data) => api.post('/login', data);
export const register = (data) => api.post('/register', data);
export const logout = () => api.post('/logout');
export const refresh = () => api.post('/refresh');
export const me = () => api.get('/me');

// Projects
const projectsApi = axios.create({
  baseURL: '/projects',
  withCredentials: true,
});
export const listProjects = () => projectsApi.get('/');
export const getProject = (id) => projectsApi.get(`/${id}`);
export const createProject = (data) => projectsApi.post('/', data);
export const updateProject = (id, data) => projectsApi.put(`/${id}`, data);
export const deleteProject = (id) => projectsApi.delete(`/${id}`);

// Tasks (nested under /projects/:projectId/tasks)
const tasksApi = (projectId) =>
  axios.create({
    baseURL: `/projects/${projectId}/tasks`,
    withCredentials: true,
  });
export const listTasks = (projectId) => tasksApi(projectId).get('/');
export const getTask = (projectId, id) => tasksApi(projectId).get(`/${id}`);
export const createTask = (projectId, data) => tasksApi(projectId).post('/', data);
export const updateTask = (projectId, id, data) =>
  tasksApi(projectId).put(`/${id}`, data);
export const deleteTask = (projectId, id) => tasksApi(projectId).delete(`/${id}`);
export const getTaskStats = (projectId) => tasksApi(projectId).get('/stats');

export default api;
