const express = require('express');
const { authenticate } = require('../middleware/authMiddleware');
const {
  listTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask,
  getTaskStats,
} = require('../controllers/taskController');

const router = express.Router({ mergeParams: true });

router.get('/', authenticate, listTasks);
router.get('/stats', authenticate, getTaskStats);
router.get('/:id', authenticate, getTask);
router.post('/', authenticate, createTask);
router.put('/:id', authenticate, updateTask);
router.delete('/:id', authenticate, deleteTask);

module.exports = router;
