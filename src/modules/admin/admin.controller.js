import { ObjectId } from "mongodb";

import { getCollection } from "../../config/db.js";

// Get all cars awaiting admin approval
export const getPendingCars = async (req, res) => {
  try {
    const carsCollection = getCollection("cars");

    const cars = await carsCollection
      .find({ status: "PENDING" })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).send({
      success: true,
      message: "Pending cars retrieved successfully.",
      data: cars,
    });
  } catch (error) {
    console.error("Get pending cars error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to retrieve pending cars.",
    });
  }
};

export const updateCarStatus = async (req, res) => {
  try {
    // 1. Validate car ID
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid car ID.",
      });
    }

    // 2. Find the car
    const carsCollection = getCollection("cars");

    const car = await carsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!car) {
      return res.status(404).send({
        success: false,
        message: "Car not found.",
      });
    }

    // 3. Validate the requested status
    const { status } = req.body;

    if (!["APPROVED", "REJECTED"].includes(status)) {
      return res.status(400).send({
        success: false,
        message: "Invalid car status. Use APPROVED or REJECTED.",
      });
    }

    // 4. Only pending cars can be reviewed
    if (car.status !== "PENDING") {
      return res.status(409).send({
        success: false,
        message: "Only pending cars can be reviewed.",
      });
    }

    // 5. Update only if the car is still pending
    const result = await carsCollection.updateOne(
      {
        _id: new ObjectId(id),
        status: "PENDING",
      },
      {
        $set: {
          status,
          updatedAt: new Date(),
        },
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(409).send({
        success: false,
        message: "This car has already been reviewed.",
      });
    }

    return res.status(200).send({
      success: true,
      message: "Car status updated successfully.",
    });
  } catch (error) {
    console.error("Update car status error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to update car status.",
    });
  }
};
