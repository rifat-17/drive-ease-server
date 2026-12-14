
import { Router } from "express";

import {
  createRental,
  getOwnerRentalRequests,
  updateRentalStatus,
  getMyRentals,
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


export default router;
