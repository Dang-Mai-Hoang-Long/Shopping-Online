import express from "express";
import asyncHandler from "../utils/asyncHandler.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import { adminOnly, protect } from "../middleware/authMiddleware.js";

const router = express.Router();
const DEFAULT_CATEGORY_NAME = "Khác";

const normalizeCategoryName = (value) => String(value || "").trim();

const resolveActiveCategoryName = async (categoryInput) => {
  const normalized = normalizeCategoryName(categoryInput);

  if (!normalized) {
    return "";
  }

  const category = await Category.findOne({
    nameKey: normalized.toLowerCase(),
    isActive: true
  });

  return category?.name || "";
};

const parseSort = (sort) => {
  const mapping = {
    newest: { createdAt: -1 },
    "price-asc": { price: 1 },
    "price-desc": { price: -1 },
    popular: { soldCount: -1, createdAt: -1 }
  };

  return mapping[sort] || mapping.newest;
};

const parseAdminSort = (sort) => {
  const mapping = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    "price-asc": { price: 1 },
    "price-desc": { price: -1 },
    "stock-asc": { stock: 1 },
    "stock-desc": { stock: -1 },
    "sold-desc": { soldCount: -1, createdAt: -1 },
    "rating-desc": { rating: -1, reviewsCount: -1 }
  };

  return mapping[String(sort || "newest")] || mapping.newest;
};

const toNumberOrNull = (value) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const {
      search = "",
      category,
      minPrice,
      maxPrice,
      sort = "newest",
      page = "1",
      limit = "12"
    } = req.query;

    const query = { isActive: true };

    if (search.trim()) {
      query.$or = [
        { name: { $regex: search.trim(), $options: "i" } },
        { description: { $regex: search.trim(), $options: "i" } },
        { category: { $regex: search.trim(), $options: "i" } }
      ];
    }

    if (category && category !== "all") {
      query.category = category;
    }

    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    const currentPage = Math.max(1, Number(page));
    const pageSize = Math.min(60, Math.max(1, Number(limit)));

    const [products, total] = await Promise.all([
      Product.find(query)
        .sort(parseSort(sort))
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize),
      Product.countDocuments(query)
    ]);

    res.json({
      products,
      pagination: {
        page: currentPage,
        limit: pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize))
      }
    });
  })
);

router.get(
  "/categories",
  asyncHandler(async (req, res) => {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 });

    if (categories.length) {
      res.json({ categories: categories.map((item) => item.name) });
      return;
    }

    const fallbackCategories = await Product.distinct("category", { isActive: true });
    res.json({ categories: fallbackCategories.sort((a, b) => a.localeCompare(b)) });
  })
);

router.get(
  "/admin/all",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const {
      search = "",
      category = "all",
      status = "all",
      minStock,
      maxStock,
      sort = "newest",
      page = "1",
      limit = "20"
    } = req.query;

    const query = {};
    const keyword = String(search || "").trim();

    if (keyword) {
      const regex = { $regex: keyword, $options: "i" };
      query.$or = [{ name: regex }, { description: regex }, { category: regex }];
    }

    if (String(category) !== "all") {
      query.category = category;
    }

    if (String(status) === "active") {
      query.isActive = true;
    }

    if (String(status) === "inactive") {
      query.isActive = false;
    }

    const minStockValue = toNumberOrNull(minStock);
    const maxStockValue = toNumberOrNull(maxStock);

    if (minStockValue !== null || maxStockValue !== null) {
      query.stock = {};
      if (minStockValue !== null) {
        query.stock.$gte = minStockValue;
      }
      if (maxStockValue !== null) {
        query.stock.$lte = maxStockValue;
      }
    }

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));

    const [products, total] = await Promise.all([
      Product.find(query)
        .sort(parseAdminSort(sort))
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize),
      Product.countDocuments(query)
    ]);

    res.json({
      products,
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
  "/admin/bulk",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const { ids = [], action, value } = req.body || {};

    if (!Array.isArray(ids) || !ids.length) {
      res.status(400);
      throw new Error("ids is required");
    }

    const uniqueIds = [...new Set(ids.map((item) => String(item)).filter(Boolean))];

    if (!uniqueIds.length) {
      res.status(400);
      throw new Error("ids is invalid");
    }

    if (action === "delete") {
      const result = await Product.deleteMany({ _id: { $in: uniqueIds } });
      res.json({
        message: "Bulk delete completed",
        matchedCount: uniqueIds.length,
        modifiedCount: result.deletedCount || 0
      });
      return;
    }

    if (action === "activate" || action === "deactivate") {
      const result = await Product.updateMany(
        { _id: { $in: uniqueIds } },
        { isActive: action === "activate" }
      );

      res.json({
        message: "Bulk status update completed",
        matchedCount: result.matchedCount || 0,
        modifiedCount: result.modifiedCount || 0
      });
      return;
    }

    if (action === "set-discount") {
      const discountPercent = clamp(Number(value || 0), 0, 100);
      const result = await Product.updateMany(
        { _id: { $in: uniqueIds } },
        { discountPercent }
      );

      res.json({
        message: "Bulk discount update completed",
        matchedCount: result.matchedCount || 0,
        modifiedCount: result.modifiedCount || 0
      });
      return;
    }

    if (action === "set-category") {
      const categoryName = await resolveActiveCategoryName(value);

      if (!categoryName) {
        res.status(400);
        throw new Error("Category does not exist or inactive");
      }

      const result = await Product.updateMany(
        { _id: { $in: uniqueIds } },
        { category: categoryName }
      );

      res.json({
        message: "Bulk category update completed",
        matchedCount: result.matchedCount || 0,
        modifiedCount: result.modifiedCount || 0
      });
      return;
    }

    res.status(400);
    throw new Error("Unsupported bulk action");
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);

    if (!product || !product.isActive) {
      res.status(404);
      throw new Error("Product not found");
    }

    res.json({ product });
  })
);

router.post(
  "/",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const payload = req.body;
    const categoryNameInput = normalizeCategoryName(payload.category || DEFAULT_CATEGORY_NAME);
    const categoryName = await resolveActiveCategoryName(categoryNameInput);

    if (!categoryName) {
      res.status(400);
      throw new Error("Category does not exist or inactive");
    }

    const product = await Product.create({
      name: payload.name,
      description: payload.description || "",
      price: Number(payload.price || 0),
      category: categoryName,
      imageUrl: payload.imageUrl,
      stock: Number(payload.stock || 0),
      rating: clamp(Number(payload.rating || 0), 0, 5),
      reviewsCount: Math.max(0, Number(payload.reviewsCount || 0)),
      discountPercent: clamp(Number(payload.discountPercent || 0), 0, 100),
      isActive: payload.isActive !== false
    });

    res.status(201).json({ product });
  })
);

router.put(
  "/:id",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);

    if (!product) {
      res.status(404);
      throw new Error("Product not found");
    }

    const payload = req.body;

    if (payload.name !== undefined) product.name = payload.name;
    if (payload.description !== undefined) product.description = payload.description;
    if (payload.price !== undefined) product.price = Number(payload.price);
    if (payload.category !== undefined) {
      const categoryName = await resolveActiveCategoryName(payload.category);

      if (!categoryName) {
        res.status(400);
        throw new Error("Category does not exist or inactive");
      }

      product.category = categoryName;
    }
    if (payload.imageUrl !== undefined) product.imageUrl = payload.imageUrl;
    if (payload.stock !== undefined) product.stock = Number(payload.stock);
    if (payload.rating !== undefined) {
      product.rating = clamp(Number(payload.rating || 0), 0, 5);
    }
    if (payload.reviewsCount !== undefined) {
      product.reviewsCount = Math.max(0, Number(payload.reviewsCount || 0));
    }
    if (payload.discountPercent !== undefined) {
      product.discountPercent = clamp(Number(payload.discountPercent || 0), 0, 100);
    }
    if (payload.isActive !== undefined) product.isActive = Boolean(payload.isActive);

    await product.save();

    res.json({ product });
  })
);

router.delete(
  "/:id",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);

    if (!product) {
      res.status(404);
      throw new Error("Product not found");
    }

    await product.deleteOne();

    res.json({ message: "Product deleted" });
  })
);

export default router;
