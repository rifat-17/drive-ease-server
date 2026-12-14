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

    // 6. Validate rating
    const { rating, comment } = req.body;

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).send({
        success: false,
        message: "Rating must be an integer between 1 and 5.",
      });
    }

    // 7. Validate comment
    if (typeof comment !== "string") {
      return res.status(400).send({
        success: false,
        message: "Comment must be between 1 and 1000 characters.",
      });
    }

    const trimmedComment = comment.trim();

    if (trimmedComment.length < 1 || trimmedComment.length > 1000) {
      return res.status(400).send({
        success: false,
        message: "Comment must be between 1 and 1000 characters.",
      });
    }

    // 8. Insert the review
    const newReview = {
      rentalId: new ObjectId(rentalId),
      carId: rental.carId,
      ownerId: rental.ownerId,
      renterId,
      rating,
      comment: trimmedComment,
      createdAt: new Date(),
    };

    const result = await reviewsCollection.insertOne(newReview);

    return res.status(201).send({
      success: true,
      message: "Review submitted successfully.",
      data: {
        reviewId: result.insertedId,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).send({
        success: false,
        message: "You have already reviewed this rental.",
      });
    }

    console.error("Create review error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to create review.",
    });
  }
};
