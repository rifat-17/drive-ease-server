import { Router } from 'express';

import { getPendingCars, updateCarStatus, getAllUsers } from './admin.controller.js';
import { verifyToken, verifyAdmin } from '../../middleware/auth.middleware.js';

const router = Router();

// Get all cars awaiting admin approval
router.get('/cars', verifyToken, verifyAdmin, getPendingCars);

// Approve or reject a pending car
router.patch('/cars/:id/status', verifyToken, verifyAdmin, updateCarStatus);

// Get all users
router.get('/users', verifyToken, verifyAdmin, getAllUsers);

export default router;
