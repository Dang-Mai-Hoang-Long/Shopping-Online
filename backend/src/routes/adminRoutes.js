import express from "express";
import bcrypt from "bcryptjs";
import asyncHandler from "../utils/asyncHandler.js";
import { adminOnly, protect } from "../middleware/authMiddleware.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";

const router = express.Router();

const PERIOD_DAYS = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "180d": 180,
  "365d": 365
};

const parsePeriodDays = (value) => PERIOD_DAYS[String(value || "30d").toLowerCase()] || PERIOD_DAYS["30d"];

const resolveBucket = (value, periodDays) => {
  const normalized = String(value || "auto").toLowerCase();

  if (["day", "week", "month"].includes(normalized)) {
    return normalized;
  }

  if (periodDays <= 45) return "day";
  if (periodDays <= 180) return "week";
  return "month";
};

const pad2 = (value) => String(value).padStart(2, "0");

const getTrendGroupBy = (bucket) => {
  if (bucket === "month") {
    return {
      year: { $year: "$createdAt" },
      month: { $month: "$createdAt" }
    };
  }

  if (bucket === "week") {
    return {
      year: { $isoWeekYear: "$createdAt" },
      week: { $isoWeek: "$createdAt" }
    };
  }

  return {
    year: { $year: "$createdAt" },
    month: { $month: "$createdAt" },
    day: { $dayOfMonth: "$createdAt" }
  };
};

const getTrendSortBy = (bucket) => {
  if (bucket === "month") {
    return { "_id.year": 1, "_id.month": 1 };
  }

  if (bucket === "week") {
    return { "_id.year": 1, "_id.week": 1 };
  }

  return { "_id.year": 1, "_id.month": 1, "_id.day": 1 };
};

const formatTrendLabel = (bucket, id) => {
  if (bucket === "month") {
    return `${pad2(id.month)}/${id.year}`;
  }

  if (bucket === "week") {
    return `Tuần ${pad2(id.week)}/${id.year}`;
  }

  return `${pad2(id.day)}/${pad2(id.month)}`;
};

const formatDayLabel = (date) => `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;

const formatMonthLabel = (year, month) => `${pad2(month)}/${year}`;

const toDayKey = (year, month, day) => `${year}-${pad2(month)}-${pad2(day)}`;

const toMonthKey = (year, month) => `${year}-${pad2(month)}`;

const calculateGrowthPercent = (current, previous) => {
  const currentValue = Number(current || 0);
  const previousValue = Number(previous || 0);

  if (!previousValue) {
    return currentValue > 0 ? 100 : 0;
  }

  return Number((((currentValue - previousValue) / previousValue) * 100).toFixed(2));
};

const normalizeSeries = (raw, timeline, keyGetter) => {
  const byKey = new Map(raw.map((entry) => [keyGetter(entry._id), entry]));

  return timeline.map((item) => {
    const data = byKey.get(item.key);
    return {
      ...item,
      revenue: Number(data?.revenue || 0),
      orders: Number(data?.orders || 0)
    };
  });
};

const buildGrowthBlock = (series) => {
  const current = series.at(-1) || { revenue: 0, orders: 0 };
  const previous = series.at(-2) || { revenue: 0, orders: 0 };

  return {
    currentRevenue: Number(current.revenue || 0),
    previousRevenue: Number(previous.revenue || 0),
    currentOrders: Number(current.orders || 0),
    previousOrders: Number(previous.orders || 0),
    revenueGrowthPercent: calculateGrowthPercent(current.revenue, previous.revenue),
    orderGrowthPercent: calculateGrowthPercent(current.orders, previous.orders)
  };
};

const toSafeUser = (user) => ({
  _id: user._id,
  name: user.name,
  username: user.username,
  email: user.email,
  phone: user.phone || "",
  role: user.role,
  isLocked: Boolean(user.isLocked),
  lastLoginAt: user.lastLoginAt,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt
});

router.get(
  "/reports/overview",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const daySeriesStart = new Date(dayStart.getTime() - 13 * 24 * 60 * 60 * 1000);
    const monthSeriesStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const yearSeriesStart = new Date(now.getFullYear() - 4, 0, 1);

    const periodDays = parsePeriodDays(req.query.period);
    const bucket = resolveBucket(req.query.bucket, periodDays);
    const periodStart = new Date(now.getTime() - periodDays * 24 * 60 * 60 * 1000);

    const nonCancelledMatch = { orderStatus: { $ne: "cancelled" } };
    const periodMatch = {
      ...nonCancelledMatch,
      createdAt: { $gte: periodStart }
    };

    const [
      totalOrders,
      completedOrders,
      pendingOrders,
      cancelledOrders,
      totalProducts,
      activeProducts,
      lowStockProducts,
      revenueAgg,
      currentMonthRevenueAgg,
      periodRevenueAgg,
      trendRaw,
      topSellingProducts,
      topRevenueProducts,
      categoryStats,
      categoryRevenue,
      dailySeriesRaw,
      monthlySeriesRaw,
      yearlySeriesRaw
    ] = await Promise.all([
      Order.countDocuments({}),
      Order.countDocuments({ orderStatus: "completed" }),
      Order.countDocuments({ orderStatus: "pending" }),
      Order.countDocuments({ orderStatus: "cancelled" }),
      Product.countDocuments({}),
      Product.countDocuments({ isActive: true }),
      Product.countDocuments({ stock: { $lte: 5 } }),
      Order.aggregate([
        { $match: nonCancelledMatch },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$totalAmount" }
          }
        }
      ]),
      Order.aggregate([
        {
          $match: {
            ...nonCancelledMatch,
            createdAt: { $gte: monthStart }
          }
        },
        {
          $group: {
            _id: null,
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 }
          }
        }
      ]),
      Order.aggregate([
        { $match: periodMatch },
        {
          $group: {
            _id: null,
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 }
          }
        }
      ]),
      Order.aggregate([
        { $match: periodMatch },
        {
          $group: {
            _id: getTrendGroupBy(bucket),
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 }
          }
        },
        { $sort: getTrendSortBy(bucket) }
      ]),
      Order.aggregate([
        { $match: periodMatch },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.product",
            name: { $first: "$items.name" },
            quantity: { $sum: "$items.quantity" },
            revenue: {
              $sum: {
                $multiply: ["$items.price", "$items.quantity"]
              }
            }
          }
        },
        { $sort: { quantity: -1, revenue: -1 } },
        { $limit: 10 }
      ]),
      Order.aggregate([
        { $match: periodMatch },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.product",
            name: { $first: "$items.name" },
            quantity: { $sum: "$items.quantity" },
            revenue: {
              $sum: {
                $multiply: ["$items.price", "$items.quantity"]
              }
            }
          }
        },
        { $sort: { revenue: -1, quantity: -1 } },
        { $limit: 10 }
      ]),
      Product.aggregate([
        {
          $group: {
            _id: "$category",
            products: { $sum: 1 },
            totalStock: { $sum: "$stock" },
            soldCount: { $sum: "$soldCount" }
          }
        },
        { $sort: { soldCount: -1 } }
      ]),
      Order.aggregate([
        { $match: periodMatch },
        { $unwind: "$items" },
        {
          $lookup: {
            from: "products",
            localField: "items.product",
            foreignField: "_id",
            as: "product"
          }
        },
        {
          $unwind: {
            path: "$product",
            preserveNullAndEmptyArrays: true
          }
        },
        {
          $group: {
            _id: { $ifNull: ["$product.category", "Chưa phân loại"] },
            revenue: {
              $sum: {
                $multiply: ["$items.price", "$items.quantity"]
              }
            },
            quantity: { $sum: "$items.quantity" }
          }
        },
        { $sort: { revenue: -1 } }
      ]),
      Order.aggregate([
        {
          $match: {
            ...nonCancelledMatch,
            createdAt: { $gte: daySeriesStart }
          }
        },
        {
          $group: {
            _id: {
              year: { $year: "$createdAt" },
              month: { $month: "$createdAt" },
              day: { $dayOfMonth: "$createdAt" }
            },
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 }
          }
        },
        { $sort: { "_id.year": 1, "_id.month": 1, "_id.day": 1 } }
      ]),
      Order.aggregate([
        {
          $match: {
            ...nonCancelledMatch,
            createdAt: { $gte: monthSeriesStart }
          }
        },
        {
          $group: {
            _id: {
              year: { $year: "$createdAt" },
              month: { $month: "$createdAt" }
            },
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 }
          }
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } }
      ]),
      Order.aggregate([
        {
          $match: {
            ...nonCancelledMatch,
            createdAt: { $gte: yearSeriesStart }
          }
        },
        {
          $group: {
            _id: {
              year: { $year: "$createdAt" }
            },
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 }
          }
        },
        { $sort: { "_id.year": 1 } }
      ])
    ]);

    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;
    const currentMonthRevenue = currentMonthRevenueAgg[0]?.revenue || 0;
    const currentMonthOrders = currentMonthRevenueAgg[0]?.orders || 0;
    const periodRevenue = periodRevenueAgg[0]?.revenue || 0;
    const periodOrders = periodRevenueAgg[0]?.orders || 0;

    const trend = trendRaw.map((entry) => ({
      key: JSON.stringify(entry._id),
      label: formatTrendLabel(bucket, entry._id),
      revenue: Number(entry.revenue || 0),
      orders: Number(entry.orders || 0)
    }));

    const dayTimeline = Array.from({ length: 14 }).map((_, index) => {
      const date = new Date(daySeriesStart.getTime() + index * 24 * 60 * 60 * 1000);
      return {
        key: toDayKey(date.getFullYear(), date.getMonth() + 1, date.getDate()),
        label: formatDayLabel(date)
      };
    });

    const monthTimeline = Array.from({ length: 12 }).map((_, index) => {
      const date = new Date(monthSeriesStart.getFullYear(), monthSeriesStart.getMonth() + index, 1);
      return {
        key: toMonthKey(date.getFullYear(), date.getMonth() + 1),
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        label: formatMonthLabel(date.getFullYear(), date.getMonth() + 1)
      };
    });

    const yearTimeline = Array.from({ length: 5 }).map((_, index) => {
      const year = now.getFullYear() - (4 - index);
      return {
        key: String(year),
        label: String(year)
      };
    });

    const growthByDay = normalizeSeries(
      dailySeriesRaw,
      dayTimeline,
      (id) => toDayKey(id.year, id.month, id.day)
    );
    const growthByMonth = normalizeSeries(
      monthlySeriesRaw,
      monthTimeline,
      (id) => toMonthKey(id.year, id.month)
    );
    const growthByYear = normalizeSeries(yearlySeriesRaw, yearTimeline, (id) => String(id.year));

    const monthlyComparison = growthByMonth.map((entry, index) => {
      const previousRevenue = Number(growthByMonth[index - 1]?.revenue || 0);
      const previousOrders = Number(growthByMonth[index - 1]?.orders || 0);

      return {
        ...entry,
        previousRevenue,
        previousOrders,
        revenueGrowthPercent: calculateGrowthPercent(entry.revenue, previousRevenue),
        orderGrowthPercent: calculateGrowthPercent(entry.orders, previousOrders)
      };
    });

    const growthRates = {
      day: buildGrowthBlock(growthByDay),
      month: buildGrowthBlock(growthByMonth),
      year: buildGrowthBlock(growthByYear)
    };

    res.json({
      filters: {
        periodDays,
        bucket
      },
      summary: {
        totalRevenue,
        currentMonthRevenue,
        currentMonthOrders,
        periodRevenue,
        periodOrders,
        totalOrders,
        completedOrders,
        pendingOrders,
        cancelledOrders,
        totalProducts,
        activeProducts,
        lowStockProducts
      },
      trend,
      monthlyComparison,
      growthRates,
      growthSeries: {
        day: growthByDay,
        month: growthByMonth,
        year: growthByYear
      },
      topSellingProducts,
      topRevenueProducts,
      categoryStats,
      categoryRevenue
    });
  })
);

router.get(
  "/users",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const {
      search = "",
      role = "all",
      status = "all",
      page = "1",
      limit = "20"
    } = req.query;

    const query = {};
    const keyword = String(search || "").trim();

    if (keyword) {
      const regex = { $regex: keyword, $options: "i" };
      query.$or = [{ name: regex }, { email: regex }, { username: regex }, { phone: regex }];
    }

    if (["customer", "admin"].includes(String(role))) {
      query.role = role;
    }

    if (String(status) === "locked") {
      query.isLocked = true;
    }

    if (String(status) === "active") {
      query.isLocked = false;
    }

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));

    const [users, total] = await Promise.all([
      User.find(query)
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize)
        .select("-password"),
      User.countDocuments(query)
    ]);

    res.json({
      users: users.map(toSafeUser),
      pagination: {
        page: currentPage,
        limit: pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize))
      }
    });
  })
);

router.patch(
  "/users/:id",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id).select("+password");

    if (!user) {
      res.status(404);
      throw new Error("User not found");
    }

    const payload = req.body || {};

    if (payload.name !== undefined) {
      const nextName = String(payload.name || "").trim();
      if (nextName.length < 2) {
        res.status(400);
        throw new Error("Name must be at least 2 characters");
      }
      user.name = nextName;
    }

    if (payload.phone !== undefined) {
      user.phone = String(payload.phone || "").trim();
    }

    if (payload.email !== undefined) {
      const nextEmail = String(payload.email || "").trim().toLowerCase();
      if (!nextEmail || !nextEmail.includes("@")) {
        res.status(400);
        throw new Error("Email is invalid");
      }

      const duplicateEmail = await User.findOne({ email: nextEmail, _id: { $ne: user._id } });
      if (duplicateEmail) {
        res.status(409);
        throw new Error("Email already in use");
      }

      user.email = nextEmail;
    }

    if (payload.username !== undefined) {
      const nextUsername = String(payload.username || "").trim().toLowerCase();
      if (nextUsername.length < 3) {
        res.status(400);
        throw new Error("Username must be at least 3 characters");
      }

      const duplicateUsername = await User.findOne({
        username: nextUsername,
        _id: { $ne: user._id }
      });

      if (duplicateUsername) {
        res.status(409);
        throw new Error("Username already in use");
      }

      user.username = nextUsername;
    }

    if (payload.role !== undefined) {
      if (!["customer", "admin"].includes(String(payload.role))) {
        res.status(400);
        throw new Error("Role is invalid");
      }
      user.role = payload.role;
    }

    if (payload.isLocked !== undefined) {
      user.isLocked = Boolean(payload.isLocked);
    }

    const passwordValue = String(payload.newPassword || "").trim();
    if (passwordValue) {
      if (passwordValue.length < 6) {
        res.status(400);
        throw new Error("Password must be at least 6 characters");
      }
      user.password = await bcrypt.hash(passwordValue, 10);
    }

    const isSelf = req.user._id.toString() === user._id.toString();

    if (isSelf && user.isLocked) {
      res.status(400);
      throw new Error("Bạn không thể tự khóa chính mình");
    }

    if (isSelf && user.role !== "admin") {
      res.status(400);
      throw new Error("Bạn không thể tự hạ quyền admin");
    }

    await user.save();

    const safeUser = await User.findById(user._id).select("-password");
    res.json({ user: toSafeUser(safeUser) });
  })
);

router.delete(
  "/users/:id",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);

    if (!user) {
      res.status(404);
      throw new Error("User not found");
    }

    if (req.user._id.toString() === user._id.toString()) {
      res.status(400);
      throw new Error("Bạn không thể tự xóa chính mình");
    }

    await user.deleteOne();

    res.json({ message: "User deleted" });
  })
);

export default router;
