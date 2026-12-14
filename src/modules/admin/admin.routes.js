import { Router } from 'express';

import {
  getPendingCars,
  updateCarStatus,
  getAllUsers,
  updateUserBlockStatus,
  getAdminOverview,
} from './admin.controller.js';
import { verifyToken, verifyAdmin } from '../../middleware/auth.middleware.js';

const router = Router();

// Get all cars awaiting admin approval
router.get('/cars', verifyToken, verifyAdmin, getPendingCars);

// Approve or reject a pending car
router.patch('/cars/:id/status', verifyToken, verifyAdmin, updateCarStatus);

// Get all users
router.get('/users', verifyToken, verifyAdmin, getAllUsers);

// Block or unblock a user
router.patch('/users/:id/block', verifyToken, verifyAdmin, updateUserBlockStatus);

// Get platform-wide dashboard statistics
router.get('/overview', verifyToken, verifyAdmin, getAdminOverview);

export default router;
