import { Router } from "express";

import { createReview, getCarReviews } from "./review.controller.js";
import {
  verifyToken,
  verifyRenter,
} from "../../middleware/auth.middleware.js";

const router = Router();

// Create a review for a completed rental (Renter only)
router.post("/", verifyToken, verifyRenter, createReview);

// Get all reviews for a specific car (public)
router.get("/car/:carId", getCarReviews);

export default router;
