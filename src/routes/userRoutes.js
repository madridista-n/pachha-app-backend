const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { validateUpdateProfile } = require('../middleware/validation');

// All user routes require authentication
router.use(authMiddleware);

// User profile routes
router.get('/profile', userController.getProfile);
router.put('/profile', validateUpdateProfile, userController.updateProfile);
router.delete('/account', userController.deleteAccount);

// Admin only routes
router.get('/all', requireRole('admin'), userController.getAllUsers);
router.get('/:id', requireRole('admin'), userController.getUserById);
router.put('/:id/role', requireRole('admin'), userController.updateUserRole);

module.exports = router;