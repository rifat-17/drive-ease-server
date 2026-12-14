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

// Get all reviews for a specific car
export const getCarReviews = async (req, res) => {
  try {
    const { carId } = req.params;

    if (!ObjectId.isValid(carId)) {
      return res.status(400).send({
        success: false,
        message: "Invalid car ID.",
      });
    }

    const reviewsCollection = getCollection("reviews");

    const page = req.query.page === undefined ? 1 : Number(req.query.page);
    const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1
    ) {
      return res.status(400).send({
        success: false,
        message: "Page and limit must be positive integers.",
      });
    }

    const pageSize = Math.min(limit, 50);
    const skip = (page - 1) * pageSize;

    const totalReviews = await reviewsCollection.countDocuments({
      carId: new ObjectId(carId),
    });

    const reviews = await reviewsCollection
      .find({ carId: new ObjectId(carId) })
      .project({ _id: 0, rating: 1, comment: 1, createdAt: 1 })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray();

    return res.status(200).send({
      success: true,
      data: reviews,
      pagination: {
        page,
        limit: pageSize,
        totalReviews,
        totalPages: Math.ceil(totalReviews / pageSize),
      },
    });
  } catch (error) {
    console.error("Get car reviews error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to fetch car reviews.",
    });
  }
};
