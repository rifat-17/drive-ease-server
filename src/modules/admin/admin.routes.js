import { Router } from 'express';

import { getPendingCars } from './admin.controller.js';
import { verifyToken, verifyAdmin } from '../../middleware/auth.middleware.js';

const router = Router();

// Get all cars awaiting admin approval
router.get('/cars', verifyToken, verifyAdmin, getPendingCars);

export default router;
