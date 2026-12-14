import { Router } from 'express';

import { getPendingCars, updateCarStatus } from './admin.controller.js';
import { verifyToken, verifyAdmin } from '../../middleware/auth.middleware.js';

const router = Router();

// Get all cars awaiting admin approval
router.get('/cars', verifyToken, verifyAdmin, getPendingCars);

// Approve or reject a pending car
router.patch('/cars/:id/status', verifyToken, verifyAdmin, updateCarStatus);

export default router;
