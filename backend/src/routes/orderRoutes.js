import express from "express";
import asyncHandler from "../utils/asyncHandler.js";
import { adminOnly, protect } from "../middleware/authMiddleware.js";
import Cart from "../models/Cart.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";

const router = express.Router();

const FREE_SHIPPING_THRESHOLD = 500000;
const DEFAULT_SHIPPING_FEE = 30000;
const ORDER_STATUSES = ["pending", "confirmed", "shipping", "completed", "cancelled"];
const PAYMENT_STATUSES = ["pending", "paid", "failed"];

const parseAdminSort = (sort) => {
  const mapping = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    total: { totalAmount: -1, createdAt: -1 },
    "total-desc": { totalAmount: -1, createdAt: -1 },
    "total-asc": { totalAmount: 1, createdAt: -1 }
  };

  return mapping[String(sort || "newest")] || mapping.newest;
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getCart = async (userId) => {
  let cart = await Cart.findOne({ user: userId });

  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }

  return cart;
};

router.post(
  "/checkout",
  protect,
  asyncHandler(async (req, res) => {
    const { shippingAddress, paymentMethod = "COD" } = req.body;

    if (!shippingAddress || !shippingAddress.fullName || !shippingAddress.phone || !shippingAddress.line1) {
      res.status(400);
      throw new Error("Shipping address is incomplete");
    }

    const cart = await getCart(req.user._id);

    if (!cart.items.length) {
      res.status(400);
      throw new Error("Cart is empty");
    }

    const ids = cart.items.map((item) => item.product);
    const products = await Product.find({ _id: { $in: ids }, isActive: true });
    const productMap = new Map(products.map((product) => [product._id.toString(), product]));

    const orderItems = [];

    for (const item of cart.items) {
      const product = productMap.get(item.product.toString());

      if (!product) {
        res.status(400);
        throw new Error(`Product no longer available: ${item.name}`);
      }

      if (product.stock < item.quantity) {
        res.status(400);
        throw new Error(`Not enough stock for ${product.name}`);
      }

      orderItems.push({
        product: product._id,
        name: product.name,
        imageUrl: product.imageUrl,
        price: product.price,
        quantity: item.quantity
      });
    }

    const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE;

    const order = await Order.create({
      user: req.user._id,
      items: orderItems,
      shippingAddress,
      paymentMethod,
      subtotal,
      shippingFee,
      totalAmount: subtotal + shippingFee
    });

    for (const item of orderItems) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: {
          stock: -item.quantity,
          soldCount: item.quantity
        }
      });
    }

    cart.items = [];
    await cart.save();

    res.status(201).json({ order });
  })
);

router.get(
  "/my",
  protect,
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ orders });
  })
);

router.get(
  "/admin/all",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const {
      search = "",
      orderStatus = "all",
      paymentStatus = "all",
      sort = "newest",
      page = "1",
      limit = "20"
    } = req.query;

    const query = {};

    if (ORDER_STATUSES.includes(String(orderStatus))) {
      query.orderStatus = orderStatus;
    }

    if (PAYMENT_STATUSES.includes(String(paymentStatus))) {
      query.paymentStatus = paymentStatus;
    }

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));
    const keyword = String(search || "").trim();
    const keywordRegex = keyword ? new RegExp(escapeRegex(keyword), "i") : null;

    const pipeline = [
      {
        $match: query
      },
      {
        $lookup: {
          from: "users",
          localField: "user",
          foreignField: "_id",
          as: "user"
        }
      },
      {
        $unwind: {
          path: "$user",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $addFields: {
          idString: { $toString: "$_id" }
        }
      }
    ];

    if (keywordRegex) {
      pipeline.push({
        $match: {
          $or: [
            { idString: keywordRegex },
            { "user.name": keywordRegex },
            { "user.email": keywordRegex },
            { "shippingAddress.fullName": keywordRegex },
            { "shippingAddress.phone": keywordRegex },
            { "shippingAddress.line1": keywordRegex },
            { "shippingAddress.district": keywordRegex },
            { "shippingAddress.city": keywordRegex }
          ]
        }
      });
    }

    pipeline.push(
      {
        $sort: parseAdminSort(sort)
      },
      {
        $facet: {
          orders: [
            { $skip: (currentPage - 1) * pageSize },
            { $limit: pageSize },
            {
              $project: {
                items: 1,
                shippingAddress: 1,
                paymentMethod: 1,
                paymentStatus: 1,
                orderStatus: 1,
                subtotal: 1,
                shippingFee: 1,
                totalAmount: 1,
                createdAt: 1,
                updatedAt: 1,
                user: {
                  _id: "$user._id",
                  name: "$user.name",
                  email: "$user.email"
                }
              }
            }
          ],
          meta: [{ $count: "total" }]
        }
      }
    );

    const [result] = await Order.aggregate(pipeline);
    const orders = result?.orders || [];
    const total = result?.meta?.[0]?.total || 0;

    res.json({
      orders,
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
  "/admin/bulk-status",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const { ids = [], orderStatus, paymentStatus } = req.body || {};

    if (!Array.isArray(ids) || !ids.length) {
      res.status(400);
      throw new Error("ids is required");
    }

    const updatePayload = {};

    if (orderStatus !== undefined) {
      if (!ORDER_STATUSES.includes(String(orderStatus))) {
        res.status(400);
        throw new Error("orderStatus is invalid");
      }
      updatePayload.orderStatus = orderStatus;
    }

    if (paymentStatus !== undefined) {
      if (!PAYMENT_STATUSES.includes(String(paymentStatus))) {
        res.status(400);
        throw new Error("paymentStatus is invalid");
      }
      updatePayload.paymentStatus = paymentStatus;
    }

    if (!Object.keys(updatePayload).length) {
      res.status(400);
      throw new Error("No status fields provided");
    }

    const result = await Order.updateMany(
      { _id: { $in: ids } },
      { $set: updatePayload }
    );

    res.json({
      message: "Bulk order status update completed",
      matchedCount: result.matchedCount || 0,
      modifiedCount: result.modifiedCount || 0
    });
  })
);

router.patch(
  "/admin/:id/status",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const { orderStatus, paymentStatus } = req.body;

    const order = await Order.findById(req.params.id);

    if (!order) {
      res.status(404);
      throw new Error("Order not found");
    }

    if (orderStatus !== undefined) {
      if (!ORDER_STATUSES.includes(String(orderStatus))) {
        res.status(400);
        throw new Error("orderStatus is invalid");
      }
      order.orderStatus = orderStatus;
    }

    if (paymentStatus !== undefined) {
      if (!PAYMENT_STATUSES.includes(String(paymentStatus))) {
        res.status(400);
        throw new Error("paymentStatus is invalid");
      }
      order.paymentStatus = paymentStatus;
    }

    await order.save();

    res.json({ order });
  })
);

router.delete(
  "/admin/:id",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);

    if (!order) {
      res.status(404);
      throw new Error("Order not found");
    }

    await order.deleteOne();

    res.json({ message: "Order deleted" });
  })
);

router.get(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);

    if (!order) {
      res.status(404);
      throw new Error("Order not found");
    }

    if (req.user.role !== "admin" && order.user.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error("You cannot view this order");
    }

    res.json({ order });
  })
);

export default router;
