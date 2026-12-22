const express = require('express');
const { authenticate } = require('../middleware/authMiddleware');
const {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  addMember,
  updateMemberRole,
  removeMember,
} = require('../controllers/projectController');

const router = express.Router();

router.get('/', authenticate, listProjects);
router.get('/:id', authenticate, getProject);
router.post('/', authenticate, createProject);
router.put('/:id', authenticate, updateProject);
router.delete('/:id', authenticate, deleteProject);
router.post('/:id/members', authenticate, addMember);
router.patch('/:id/members/role', authenticate, updateMemberRole);
router.delete('/:id/members', authenticate, removeMember);

module.exports = router;
