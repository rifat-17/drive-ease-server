
import { Router } from "express";

import {
  createRental,
  getOwnerRentalRequests,
} from "./rental.controller.js";

import {
  createRental,
  getOwnerRentalRequests,
  updateRentalStatus,
} from "./rental.controller.js";

import {
  verifyToken,
  verifyRenter,
  verifyOwner,
} from "../../middleware/auth.middleware.js";

const router = Router();

// Create a rental request (Renter only)
router.post("/", verifyToken, verifyRenter, createRental);

// Get rental requests for the logged-in owner
router.get("/owner", verifyToken, verifyOwner, getOwnerRentalRequests);

// Accept or reject a rental request (Owner only)
router.patch(
  "/:id/status",
  verifyToken,
  verifyOwner,
  updateRentalStatus
);


export default router;
