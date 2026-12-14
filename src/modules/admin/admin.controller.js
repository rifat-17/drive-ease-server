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
