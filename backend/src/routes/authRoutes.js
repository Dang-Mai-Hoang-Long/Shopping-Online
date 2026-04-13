import express from "express";
import bcrypt from "bcryptjs";
import asyncHandler from "../utils/asyncHandler.js";
import User from "../models/User.js";
import { signToken } from "../utils/jwt.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { name, email, password, username } = req.body;

    if (!name || !email || !password) {
      res.status(400);
      throw new Error("Name, email and password are required");
    }

    if (password.length < 6) {
      res.status(400);
      throw new Error("Password must be at least 6 characters");
    }

    const emailValue = email.toLowerCase().trim();
    const usernameValue = String(username || emailValue.split("@")[0] || "")
      .trim()
      .toLowerCase();

    if (usernameValue.length < 3) {
      res.status(400);
      throw new Error("Username must be at least 3 characters");
    }

    const [emailExists, usernameExists] = await Promise.all([
      User.findOne({ email: emailValue }),
      User.findOne({ username: usernameValue })
    ]);

    if (emailExists) {
      res.status(409);
      throw new Error("Email already registered");
    }

    if (usernameExists) {
      res.status(409);
      throw new Error("Username already registered");
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      username: usernameValue,
      email: emailValue,
      phone: String(req.body.phone || "").trim(),
      password: hashedPassword
    });

    const token = signToken(user);

    res.status(201).json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isLocked: user.isLocked,
        lastLoginAt: user.lastLoginAt
      }
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, username, identifier, password } = req.body;

    const loginKey = String(identifier || email || username || "")
      .trim()
      .toLowerCase();

    if (!loginKey || !password) {
      res.status(400);
      throw new Error("Identifier and password are required");
    }

    const user = await User.findOne({
      $or: [{ email: loginKey }, { username: loginKey }]
    }).select("+password");

    if (!user) {
      res.status(401);
      throw new Error("Invalid username/email or password");
    }

    if (user.isLocked) {
      res.status(403);
      throw new Error("Account has been locked");
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      res.status(401);
      throw new Error("Invalid username/email or password");
    }

    const token = signToken(user);
    user.lastLoginAt = new Date();
    await user.save();

    res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isLocked: user.isLocked,
        lastLoginAt: user.lastLoginAt
      }
    });
  })
);

router.get(
  "/me",
  protect,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
  })
);

export default router;
