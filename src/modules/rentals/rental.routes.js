
import { Router } from "express";

import {
  createRental,
  getOwnerRentalRequests,
  updateRentalStatus,
  getMyRentals,
  cancelRental,
  completeRental,
} from "./rental.controller.js";

import {
  verifyToken,
  verifyRenter,
  verifyOwner,
} from "../../middleware/auth.middleware.js";

const router = Router();

// Create a rental request (Renter only)
router.post("/", verifyToken, verifyRenter, createRental);

// Get rentals requested by the logged-in renter
router.get("/my-rentals", verifyToken, verifyRenter, getMyRentals);

// Get rental requests for the logged-in owner
router.get("/owner", verifyToken, verifyOwner, getOwnerRentalRequests);

// Accept or reject a rental request (Owner only)
router.patch(
  "/:id/status",
  verifyToken,
  verifyOwner,
  updateRentalStatus
);

// Cancel a pending rental request (Renter only)
router.patch("/:id/cancel", verifyToken, verifyRenter, cancelRental);

// Mark an accepted rental as completed (Owner only)
router.patch("/:id/complete", verifyToken, verifyOwner, completeRental);


export default router;
