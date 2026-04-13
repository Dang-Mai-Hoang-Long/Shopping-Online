import express from "express";
import asyncHandler from "../utils/asyncHandler.js";
import { protect } from "../middleware/authMiddleware.js";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";

const router = express.Router();

const getOrCreateCart = async (userId) => {
  let cart = await Cart.findOne({ user: userId });

  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }

  return cart;
};

router.get(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req.user._id);

    res.json({ cart });
  })
);

router.post(
  "/items",
  protect,
  asyncHandler(async (req, res) => {
    const { productId, quantity = 1 } = req.body;

    if (!productId) {
      res.status(400);
      throw new Error("productId is required");
    }

    const product = await Product.findById(productId);

    if (!product || !product.isActive) {
      res.status(404);
      throw new Error("Product not found");
    }

    if (product.stock <= 0) {
      res.status(400);
      throw new Error("Product is out of stock");
    }

    const cart = await getOrCreateCart(req.user._id);
    const existingIndex = cart.items.findIndex((item) => item.product.toString() === productId);
    const addQuantity = Math.max(1, Number(quantity));

    if (existingIndex >= 0) {
      cart.items[existingIndex].quantity = Math.min(
        product.stock,
        cart.items[existingIndex].quantity + addQuantity
      );
      cart.items[existingIndex].price = product.price;
      cart.items[existingIndex].name = product.name;
      cart.items[existingIndex].imageUrl = product.imageUrl;
    } else {
      cart.items.push({
        product: product._id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        quantity: Math.min(product.stock, addQuantity)
      });
    }

    await cart.save();

    res.status(201).json({ cart });
  })
);

router.patch(
  "/items/:productId",
  protect,
  asyncHandler(async (req, res) => {
    const { quantity } = req.body;

    if (quantity === undefined) {
      res.status(400);
      throw new Error("quantity is required");
    }

    const cart = await getOrCreateCart(req.user._id);
    const item = cart.items.find((entry) => entry.product.toString() === req.params.productId);

    if (!item) {
      res.status(404);
      throw new Error("Item not found in cart");
    }

    const product = await Product.findById(req.params.productId);

    if (!product || !product.isActive) {
      res.status(404);
      throw new Error("Product not found");
    }

    const nextQuantity = Number(quantity);

    if (nextQuantity <= 0) {
      cart.items = cart.items.filter((entry) => entry.product.toString() !== req.params.productId);
    } else {
      item.quantity = Math.min(product.stock, nextQuantity);
      item.price = product.price;
      item.name = product.name;
      item.imageUrl = product.imageUrl;
    }

    await cart.save();

    res.json({ cart });
  })
);

router.delete(
  "/items/:productId",
  protect,
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req.user._id);

    cart.items = cart.items.filter((item) => item.product.toString() !== req.params.productId);
    await cart.save();

    res.json({ cart });
  })
);

router.delete(
  "/clear",
  protect,
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req.user._id);
    cart.items = [];
    await cart.save();

    res.json({ cart });
  })
);

export default router;
