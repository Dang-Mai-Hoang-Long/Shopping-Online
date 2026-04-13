import express from "express";
import asyncHandler from "../utils/asyncHandler.js";
import { protect } from "../middleware/authMiddleware.js";
import Wishlist from "../models/Wishlist.js";
import Product from "../models/Product.js";

const router = express.Router();

/**
 * @route   GET /api/wishlist
 * @desc    Get user's wishlist
 * @access  Private
 */
router.get(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    let wishlist = await Wishlist.findOne({ user: req.user._id }).populate({
      path: "items.product",
      select: "name slug price discountPercent imageUrl stock rating reviewsCount category isActive"
    });

    if (!wishlist) {
      wishlist = new Wishlist({
        user: req.user._id,
        items: []
      });
      await wishlist.save();
    }

    // Filter out inactive products
    wishlist.items = wishlist.items.filter(
      item => item.product && item.product.isActive
    );

    res.json({
      success: true,
      data: wishlist
    });
  })
);

/**
 * @route   POST /api/wishlist
 * @desc    Add product to wishlist
 * @access  Private
 */
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const { productId } = req.body;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: "Product ID is required"
      });
    }

    // Check if product exists and is active
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found"
      });
    }

    if (!product.isActive) {
      return res.status(400).json({
        success: false,
        message: "Product is not available"
      });
    }

    // Find or create wishlist
    let wishlist = await Wishlist.findOne({ user: req.user._id });
    if (!wishlist) {
      wishlist = new Wishlist({
        user: req.user._id,
        items: []
      });
    }

    // Add product to wishlist
    await wishlist.addProduct(productId);

    // Populate and return
    wishlist = await Wishlist.findOne({ user: req.user._id }).populate({
      path: "items.product",
      select: "name slug price discountPercent imageUrl stock rating reviewsCount category"
    });

    res.json({
      success: true,
      data: wishlist,
      message: "Product added to wishlist"
    });
  })
);

/**
 * @route   DELETE /api/wishlist/:productId
 * @desc    Remove product from wishlist
 * @access  Private
 */
router.delete(
  "/:productId",
  protect,
  asyncHandler(async (req, res) => {
    const { productId } = req.params;

    const wishlist = await Wishlist.findOne({ user: req.user._id });
    if (!wishlist) {
      return res.status(404).json({
        success: false,
        message: "Wishlist not found"
      });
    }

    await wishlist.removeProduct(productId);

    // Populate and return
    const updatedWishlist = await Wishlist.findOne({ user: req.user._id }).populate({
      path: "items.product",
      select: "name slug price discountPercent imageUrl stock rating reviewsCount category"
    });

    res.json({
      success: true,
      data: updatedWishlist,
      message: "Product removed from wishlist"
    });
  })
);

/**
 * @route   POST /api/wishlist/check
 * @desc    Check if product is in wishlist
 * @access  Private
 */
router.post(
  "/check",
  protect,
  asyncHandler(async (req, res) => {
    const { productId } = req.body;

    const wishlist = await Wishlist.findOne({ user: req.user._id });
    
    const isInWishlist = wishlist ? wishlist.hasProduct(productId) : false;

    res.json({
      success: true,
      data: {
        isInWishlist
      }
    });
  })
);

/**
 * @route   DELETE /api/wishlist
 * @desc    Clear entire wishlist
 * @access  Private
 */
router.delete(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const wishlist = await Wishlist.findOne({ user: req.user._id });
    
    if (wishlist) {
      wishlist.items = [];
      await wishlist.save();
    }

    res.json({
      success: true,
      message: "Wishlist cleared"
    });
  })
);

export default router;
