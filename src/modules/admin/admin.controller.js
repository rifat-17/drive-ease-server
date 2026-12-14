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

// Get all users for the admin dashboard
export const getAllUsers = async (req, res) => {
  try {
    const usersCollection = getCollection("users");

    const users = await usersCollection
      .find(
        {},
        {
          projection: {
            _id: 1,
            name: 1,
            email: 1,
            emailVerified: 1,
            role: 1,
            isBlocked: 1,
            subscriptionPlan: 1,
            createdAt: 1,
            updatedAt: 1,
          },
        }
      )
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).send({
      success: true,
      message: "Users retrieved successfully.",
      data: users,
    });
  } catch (error) {
    console.error("Get all users error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to retrieve users.",
    });
  }
};

export const updateUserBlockStatus = async (req, res) => {
  try {
    // 1. Validate user ID
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid user ID.",
      });
    }

    // 2. Find the user
    const usersCollection = getCollection("users");

    const user = await usersCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!user) {
      return res.status(404).send({
        success: false,
        message: "User not found.",
      });
    }

    // 3. Validate the requested block status
    const { isBlocked } = req.body;

    if (typeof isBlocked !== "boolean") {
      return res.status(400).send({
        success: false,
        message: "Invalid block status. Use true or false.",
      });
    }

    // 4. Admin accounts are protected
    if (user.role === "ADMIN") {
      return res.status(403).send({
        success: false,
        message:
          "Admin accounts cannot be blocked or unblocked through this endpoint.",
      });
    }

    // 5. Update only if the role has not changed since lookup
    const result = await usersCollection.updateOne(
      {
        _id: new ObjectId(id),
        role: user.role,
      },
      {
        $set: {
          isBlocked,
          updatedAt: new Date(),
        },
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(409).send({
        success: false,
        message: "User block status was not changed.",
      });
    }

    return res.status(200).send({
      success: true,
      message: isBlocked
        ? "User blocked successfully."
        : "User unblocked successfully.",
    });
  } catch (error) {
    console.error("Update user block status error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to update user block status.",
    });
  }
};

// Get platform-wide statistics for the admin dashboard
export const getAdminOverview = async (req, res) => {
  try {
    const usersCollection = getCollection("users");
    const carsCollection = getCollection("cars");
    const rentalsCollection = getCollection("rentals");

    const [
      totalUsers,
      totalRenters,
      totalOwners,
      blockedUsers,
      totalCars,
      pendingCars,
      availableCars,
      rentalStats,
    ] = await Promise.all([
      usersCollection.countDocuments({}),
      usersCollection.countDocuments({ role: "RENTER" }),
      usersCollection.countDocuments({ role: "OWNER" }),
      usersCollection.countDocuments({ isBlocked: true }),
      carsCollection.countDocuments({}),
      carsCollection.countDocuments({ status: "PENDING" }),
      carsCollection.countDocuments({ status: "APPROVED", isActive: true }),
      rentalsCollection
        .aggregate([
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
              revenue: {
                $sum: {
                  $cond: [
                    { $eq: ["$status", "COMPLETED"] },
                    "$totalPrice",
                    0,
                  ],
                },
              },
            },
          },
        ])
        .toArray(),
    ]);

    const statusCount = (status) =>
      rentalStats.find((item) => item._id === status)?.count || 0;

    const totalRentals = rentalStats.reduce(
      (total, item) => total + item.count,
      0
    );

    const totalRevenue = rentalStats.reduce(
      (total, item) => total + item.revenue,
      0
    );

    return res.status(200).send({
      success: true,
      data: {
        totalUsers,
        totalRenters,
        totalOwners,
        blockedUsers,
        totalCars,
        pendingCars,
        availableCars,
        totalRentals,
        pendingRentals: statusCount("PENDING"),
        acceptedRentals: statusCount("ACCEPTED"),
        completedRentals: statusCount("COMPLETED"),
        cancelledRentals: statusCount("CANCELLED"),
        rejectedRentals: statusCount("REJECTED"),
        totalRevenue,
      },
    });
  } catch (error) {
    console.error("Get admin overview error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to retrieve admin overview.",
    });
  }
};
