import express from "express";
import asyncHandler from "../utils/asyncHandler.js";
import { adminOnly, protect } from "../middleware/authMiddleware.js";
import Category from "../models/Category.js";
import Product from "../models/Product.js";

const router = express.Router();
const DEFAULT_CATEGORY_NAME = "Khác";

const normalizeCategoryName = (value) => String(value || "").trim();

const getUsageMapByNames = async (names = []) => {
  if (!Array.isArray(names) || !names.length) {
    return new Map();
  }

  const usageStats = await Product.aggregate([
    {
      $match: {
        category: { $in: names }
      }
    },
    {
      $group: {
        _id: "$category",
        productCount: { $sum: 1 },
        activeProductCount: {
          $sum: {
            $cond: [{ $eq: ["$isActive", true] }, 1, 0]
          }
        }
      }
    }
  ]);

  return new Map(
    usageStats.map((entry) => [
      entry._id,
      {
        productCount: entry.productCount,
        activeProductCount: entry.activeProductCount
      }
    ])
  );
};

const ensureFallbackCategory = async () => {
  let fallback = await Category.findOne({ nameKey: DEFAULT_CATEGORY_NAME.toLowerCase() });

  if (!fallback) {
    fallback = await Category.create({
      name: DEFAULT_CATEGORY_NAME,
      description: `Danh mục ${DEFAULT_CATEGORY_NAME}`,
      isActive: true
    });
  }

  if (!fallback.isActive) {
    fallback.isActive = true;
    await fallback.save();
  }

  return fallback;
};

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 });

    res.json({
      categories: categories.map((item) => item.name)
    });
  })
);

router.get(
  "/admin/all",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const {
      search = "",
      status = "all",
      page = "1",
      limit = "20"
    } = req.query;

    const query = {};
    const keyword = String(search || "").trim();

    if (keyword) {
      const regex = { $regex: keyword, $options: "i" };
      query.$or = [{ name: regex }, { description: regex }];
    }

    if (String(status) === "active") {
      query.isActive = true;
    }

    if (String(status) === "inactive") {
      query.isActive = false;
    }

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));

    const [categories, total] = await Promise.all([
      Category.find(query)
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize),
      Category.countDocuments(query)
    ]);

    const usageMap = await getUsageMapByNames(categories.map((item) => item.name));

    const payload = categories.map((category) => {
      const usage = usageMap.get(category.name) || { productCount: 0, activeProductCount: 0 };

      return {
        ...category.toObject(),
        productCount: usage.productCount,
        activeProductCount: usage.activeProductCount
      };
    });

    res.json({
      categories: payload,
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
  "/bulk",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const { ids = [], action } = req.body || {};

    if (!Array.isArray(ids) || !ids.length) {
      res.status(400);
      throw new Error("ids is required");
    }

    const categories = await Category.find({ _id: { $in: ids } });

    if (!categories.length) {
      res.status(404);
      throw new Error("No categories found");
    }

    const defaultNameLower = DEFAULT_CATEGORY_NAME.toLowerCase();

    if (action === "activate" || action === "deactivate") {
      const result = await Category.updateMany(
        { _id: { $in: categories.map((item) => item._id) } },
        { isActive: action === "activate" }
      );

      res.json({
        message: "Bulk category status update completed",
        matchedCount: result.matchedCount || 0,
        modifiedCount: result.modifiedCount || 0
      });
      return;
    }

    if (action === "delete") {
      const removable = categories.filter((item) => item.name.toLowerCase() !== defaultNameLower);

      if (!removable.length) {
        res.status(400);
        throw new Error("Default category cannot be deleted");
      }

      const fallback = await ensureFallbackCategory();
      const removableNames = removable.map((item) => item.name);

      await Promise.all([
        Product.updateMany({ category: { $in: removableNames } }, { category: fallback.name }),
        Category.deleteMany({ _id: { $in: removable.map((item) => item._id) } })
      ]);

      res.json({
        message: "Bulk category delete completed",
        matchedCount: removable.length,
        modifiedCount: removable.length
      });
      return;
    }

    res.status(400);
    throw new Error("Unsupported bulk action");
  })
);

router.post(
  "/",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const name = normalizeCategoryName(req.body.name);

    if (!name) {
      res.status(400);
      throw new Error("Category name is required");
    }

    const nameKey = name.toLowerCase();
    const exists = await Category.findOne({ nameKey });

    if (exists) {
      res.status(409);
      throw new Error("Category already exists");
    }

    const category = await Category.create({
      name,
      description: String(req.body.description || "").trim(),
      isActive: req.body.isActive !== false
    });

    res.status(201).json({ category });
  })
);

router.put(
  "/:id",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);

    if (!category) {
      res.status(404);
      throw new Error("Category not found");
    }

    const oldName = category.name;
    const nextName = req.body.name !== undefined ? normalizeCategoryName(req.body.name) : category.name;

    if (!nextName) {
      res.status(400);
      throw new Error("Category name is required");
    }

    const duplicate = await Category.findOne({
      nameKey: nextName.toLowerCase(),
      _id: { $ne: category._id }
    });

    if (duplicate) {
      res.status(409);
      throw new Error("Category name already in use");
    }

    category.name = nextName;

    if (req.body.description !== undefined) {
      category.description = String(req.body.description || "").trim();
    }

    if (req.body.isActive !== undefined) {
      category.isActive = Boolean(req.body.isActive);
    }

    await category.save();

    if (oldName !== category.name) {
      await Product.updateMany({ category: oldName }, { category: category.name });
    }

    res.json({ category });
  })
);

router.delete(
  "/:id",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);

    if (!category) {
      res.status(404);
      throw new Error("Category not found");
    }

    if (category.name.toLowerCase() === DEFAULT_CATEGORY_NAME.toLowerCase()) {
      res.status(400);
      throw new Error("Default category cannot be deleted");
    }

    const fallback = await ensureFallbackCategory();

    await Product.updateMany({ category: category.name }, { category: fallback.name });
    await category.deleteOne();

    res.json({ message: "Category deleted" });
  })
);

export default router;
