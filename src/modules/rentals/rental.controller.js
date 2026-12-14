
import { ObjectId } from "mongodb";
import { getCollection } from "../../config/db.js";

const DAY_IN_MS = 24 * 60 * 60 * 1000;



export const createRental = async (req, res) => {
  try {
    const { carId, pickupDate, returnDate, pickupTime, message } = req.body;

    // 1. Validate car ID
    if (!ObjectId.isValid(carId)) {
      return res.status(400).send({
        success: false,
        message: "Invalid car ID.",
      });
    }

    // 2. Validate dates
    const isValidDate = (value) => {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
      }

      const date = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    };

    if (!isValidDate(pickupDate) || !isValidDate(returnDate)) {
      return res.status(400).send({
        success: false,
        message: "Invalid pickup or return date.",
      });
    }

    // 3. Validate pickup time
    if (
      typeof pickupTime !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(pickupTime)
    ) {
      return res.status(400).send({
        success: false,
        message: "A valid pickup time is required (HH:mm).",
      });
    }

    const pickup = new Date(`${pickupDate}T00:00:00.000Z`);
    const returning = new Date(`${returnDate}T00:00:00.000Z`);

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    if (pickup < today) {
      return res.status(400).send({
        success: false,
        message: "Pickup date cannot be in the past.",
      });
    }

    if (returning <= pickup) {
      return res.status(400).send({
        success: false,
        message: "Return date must be after pickup date.",
      });
    }

    // 4. Calculate rental duration
    const totalDays = (returning - pickup) / DAY_IN_MS;

    // 5. Get collections and authenticated renter
    const carsCollection = getCollection("cars");
    const rentalsCollection = getCollection("rentals");

    const renterId = new ObjectId(req.user._id);

    // 6. Find an approved and active car
    const car = await carsCollection.findOne({
      _id: new ObjectId(carId),
      status: "APPROVED",
      isActive: true,
    });

    if (!car) {
      return res.status(404).send({
        success: false,
        message: "Car not found or unavailable.",
      });
    }

    // 7. Validate car ownership
    if (!(car.ownerId instanceof ObjectId)) {
      return res.status(400).send({
        success: false,
        message: "This car does not have a valid owner.",
      });
    }

    if (car.ownerId.equals(renterId)) {
      return res.status(403).send({
        success: false,
        message: "You cannot rent your own car.",
      });
    }

    // 8. Check overlapping rentals
    const overlappingRental = await rentalsCollection.findOne({
      carId: car._id,
      $or: [
        {
          status: "ACCEPTED",
          pickupDate: { $lt: returning },
          returnDate: { $gt: pickup },
        },
        {
          renterId,
          status: "PENDING",
          pickupDate: { $lt: returning },
          returnDate: { $gt: pickup },
        },
      ],
    });

    if (overlappingRental) {
      return res.status(409).send({
        success: false,
        message: "You cannot request this car for the selected dates.",
      });
    }

    // 9. Calculate total price on the server
    const totalPrice = car.dailyRate * totalDays;

    // 10. Create rental document
    const newRental = {
      carId: car._id,
      renterId,
      ownerId: car.ownerId,
      pickupDate: pickup,
      returnDate: returning,
      pickupTime,
      totalDays,
      dailyRate: car.dailyRate,
      totalPrice,
      message: typeof message === "string" ? message.trim() : "",
      status: "PENDING",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await rentalsCollection.insertOne(newRental);

    return res.status(201).send({
      success: true,
      message: "Rental request submitted successfully.",
      data: {
        _id: result.insertedId,
        ...newRental,
      },
    });
  } catch (error) {
    console.error("Create rental error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to create rental request.",
    });
  }
};




export const getOwnerRentalRequests = async (req, res) => {
  try {
    const rentalsCollection = getCollection("rentals");

    // Identify the authenticated owner
    const ownerId = new ObjectId(req.user._id);

    const rentalRequests = await rentalsCollection
      .aggregate([
        // 1. Get only this owner's rental requests
        {
          $match: { ownerId },
        },

        // 2. Sort newest requests first
        {
          $sort: { createdAt: -1 },
        },

        // 3. Get car information
        {
          $lookup: {
            from: "cars",
            localField: "carId",
            foreignField: "_id",
            as: "car",
          },
        },

        // 4. Get renter information
        {
          $lookup: {
            from: "users",
            localField: "renterId",
            foreignField: "_id",
            as: "renter",
          },
        },

        // 5. Convert lookup arrays into objects
        {
          $unwind: {
            path: "$car",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $unwind: {
            path: "$renter",
            preserveNullAndEmptyArrays: true,
          },
        },

        // 6. Return only the information we need
        {
          $project: {
            carId: 1,
            renterId: 1,
            ownerId: 1,
            pickupDate: 1,
            returnDate: 1,
            pickupTime: 1,
            totalDays: 1,
            dailyRate: 1,
            totalPrice: 1,
            message: 1,
            status: 1,
            createdAt: 1,

            car: {
              brand: "$car.brand",
              model: "$car.model",
              year: "$car.year",
              images: "$car.images",
              pickupLocation: "$car.pickupLocation",
            },

            renter: {
              name: "$renter.name",
              email: "$renter.email",
              image: "$renter.image",
            },
          },
        },
      ])
      .toArray();

    return res.status(200).send({
      success: true,
      message: "Owner rental requests retrieved successfully.",
      data: rentalRequests,
    });
  } catch (error) {
    console.error("Get owner rental requests error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to retrieve rental requests.",
    });
  }
};



export const getMyRentals = async (req, res) => {
  try {
    const rentalsCollection = getCollection("rentals");

    // Identify the authenticated renter
    const renterId = new ObjectId(req.user._id);

    // Newest rentals first, with the related car joined in
    const rentals = await rentalsCollection
      .aggregate([
        { $match: { renterId } },
        { $sort: { createdAt: -1 } },
        {
          $lookup: {
            from: "cars",
            localField: "carId",
            foreignField: "_id",
            as: "car",
          },
        },
        { $unwind: { path: "$car", preserveNullAndEmptyArrays: true } },
        {
          $lookup: {
            from: "users",
            localField: "ownerId",
            foreignField: "_id",
            as: "owner",
          },
        },
        { $unwind: { path: "$owner", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            carId: 1,
            renterId: 1,
            ownerId: 1,
            pickupDate: 1,
            returnDate: 1,
            pickupTime: 1,
            totalDays: 1,
            dailyRate: 1,
            totalPrice: 1,
            message: 1,
            status: 1,
            createdAt: 1,
            car: {
              brand: "$car.brand",
              model: "$car.model",
              year: "$car.year",
              images: "$car.images",
              pickupLocation: "$car.pickupLocation",
            },
            owner: {
              name: "$owner.name",
              email: "$owner.email",
            },
          },
        },
      ])
      .toArray();

    return res.status(200).send({
      success: true,
      message: "Rentals retrieved successfully.",
      data: rentals,
    });
  } catch (error) {
    console.error("Get my rentals error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to retrieve rentals.",
    });
  }
};

export const updateRentalStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    // 1. Validate rental ID
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid rental ID.",
      });
    }

    // 2. Validate requested status
    if (!["ACCEPTED", "REJECTED"].includes(status)) {
      return res.status(400).send({
        success: false,
        message: "Status must be ACCEPTED or REJECTED.",
      });
    }

    const rentalsCollection = getCollection("rentals");

    const rentalId = new ObjectId(id);
    const ownerId = new ObjectId(req.user._id);

    // 3. Find a pending rental belonging to this owner
    const rental = await rentalsCollection.findOne({
      _id: rentalId,
      ownerId,
      status: "PENDING",
    });

    if (!rental) {
      return res.status(404).send({
        success: false,
        message: "Pending rental request not found.",
      });
    }

    // 4. Check date information before accepting
    if (status === "ACCEPTED") {
      if (
        !(rental.pickupDate instanceof Date) ||
        !(rental.returnDate instanceof Date)
      ) {
        return res.status(400).send({
          success: false,
          message: "This rental request has invalid date information.",
        });
      }

      // 5. Check for another accepted rental with overlapping dates
      const overlappingRental = await rentalsCollection.findOne({
        _id: { $ne: rentalId },
        carId: rental.carId,
        status: "ACCEPTED",
        pickupDate: { $lt: rental.returnDate },
        returnDate: { $gt: rental.pickupDate },
      });

      if (overlappingRental) {
        return res.status(409).send({
          success: false,
          message: "This car already has an accepted rental for these dates.",
        });
      }
    }

    // 6. Update only if the request is still pending
    const result = await rentalsCollection.updateOne(
      {
        _id: rentalId,
        ownerId,
        status: "PENDING",
      },
      {
        $set: {
          status,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(409).send({
        success: false,
        message: "This rental request has already been updated.",
      });
    }

    // 7. Return updated rental
    const updatedRental = await rentalsCollection.findOne({
      _id: rentalId,
    });

    return res.status(200).send({
      success: true,
      message: `Rental request ${status.toLowerCase()} successfully.`,
      data: updatedRental,
    });
  } catch (error) {
    console.error("Update rental status error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to update rental status.",
    });
  }
};

export const cancelRental = async (req, res) => {
  try {
    // 1. Validate rental ID
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid rental ID.",
      });
    }

    // 2. Find the rental
    const rentalsCollection = getCollection("rentals");

    const rental = await rentalsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!rental) {
      return res.status(404).send({
        success: false,
        message: "Rental not found.",
      });
    }

    // 3. Verify the rental belongs to the authenticated renter
    const renterId = new ObjectId(req.user._id);

    if (String(rental.renterId) !== String(renterId)) {
      return res.status(403).send({
        success: false,
        message: "You are not authorized to cancel this rental.",
      });
    }

    // 4. Only pending rentals can be cancelled
    if (rental.status !== "PENDING") {
      return res.status(400).send({
        success: false,
        message: "Only pending rentals can be cancelled.",
      });
    }

    // 5. Cancel the rental with a conditional update
    const result = await rentalsCollection.updateOne(
      {
        _id: new ObjectId(id),
        renterId: new ObjectId(req.user._id),
        status: "PENDING",
      },
      {
        $set: { status: "CANCELLED" },
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(409).send({
        success: false,
        message:
          "Rental could not be cancelled. Its status may have changed.",
      });
    }

    return res.status(200).send({
      success: true,
      message: "Rental cancelled successfully.",
    });
  } catch (error) {
    console.error("Cancel rental error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to cancel rental.",
    });
  }
};

export const completeRental = async (req, res) => {
  try {
    // 1. Validate rental ID
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid rental ID.",
      });
    }

    // 2. Find the rental
    const rentalsCollection = getCollection("rentals");

    const rental = await rentalsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!rental) {
      return res.status(404).send({
        success: false,
        message: "Rental not found.",
      });
    }

    // 3. Verify the rental belongs to the authenticated owner
    const ownerId = new ObjectId(req.user._id);

    if (String(rental.ownerId) !== String(ownerId)) {
      return res.status(403).send({
        success: false,
        message: "You are not authorized to complete this rental.",
      });
    }

    // 4. Only accepted rentals can be completed
    if (rental.status !== "ACCEPTED") {
      return res.status(400).send({
        success: false,
        message: "Only accepted rentals can be completed.",
      });
    }

    // 5. Validate the return date
    const returnDate = rental.returnDate;

    if (!(returnDate instanceof Date) || Number.isNaN(returnDate.getTime())) {
      return res.status(400).send({
        success: false,
        message: "Rental return date is invalid.",
      });
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    if (returnDate > today) {
      return res.status(400).send({
        success: false,
        message: "Rental cannot be completed before its return date.",
      });
    }

    // 6. Complete the rental with a conditional update
    const result = await rentalsCollection.updateOne(
      {
        _id: new ObjectId(id),
        ownerId: new ObjectId(req.user._id),
        status: "ACCEPTED",
        returnDate: { $lte: today },
      },
      {
        $set: { status: "COMPLETED" },
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(409).send({
        success: false,
        message:
          "Rental could not be completed. Its status or return date may have changed.",
      });
    }

    return res.status(200).send({
      success: true,
      message: "Rental completed successfully.",
    });
  } catch (error) {
    console.error("Complete rental error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to complete rental.",
    });
  }
};
