const express = require('express');
const { authenticate, authorize } = require('../middleware/authMiddleware');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.get('/me', authenticate, asyncHandler(async (req, res) => {
  res.json({ user: req.user });
}));

router.get('/admin-only', authenticate, authorize('owner', 'admin'), asyncHandler(async (req, res) => {
  res.json({ message: 'Admin route accessible', user: req.user });
}));

module.exports = router;
