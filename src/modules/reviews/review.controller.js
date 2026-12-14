import { ObjectId } from "mongodb";

import { getCollection } from "../../config/db.js";

// Create a review for a completed rental
export const createReview = async (req, res) => {
  try {
    // 1. Validate rental ID
    const { rentalId } = req.body;

    if (!ObjectId.isValid(rentalId)) {
      return res.status(400).send({
        success: false,
        message: "Invalid rental ID.",
      });
    }

    // 2. Find the rental
    const rentalsCollection = getCollection("rentals");

    const rental = await rentalsCollection.findOne({
      _id: new ObjectId(rentalId),
    });

    if (!rental) {
      return res.status(404).send({
        success: false,
        message: "Rental not found.",
      });
    }

    // 3. Verify the rental belongs to the authenticated renter
    const renterId = new ObjectId(req.user._id);

    if (!rental.renterId.equals(renterId)) {
      return res.status(403).send({
        success: false,
        message: "You can only review your own rentals.",
      });
    }

    // 4. Only completed rentals can be reviewed
    if (rental.status !== "COMPLETED") {
      return res.status(400).send({
        success: false,
        message: "You can only review completed rentals.",
      });
    }

    // 5. Prevent duplicate reviews
    const reviewsCollection = getCollection("reviews");

    const existingReview = await reviewsCollection.findOne({
      rentalId: new ObjectId(rentalId),
    });

    if (existingReview) {
      return res.status(409).send({
        success: false,
        message: "You have already reviewed this rental.",
      });
    }

    // TODO: Validate rating and comment, then insert the review.
  } catch (error) {
    console.error("Create review error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to create review.",
    });
  }
};
