import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Category from "../models/Category.js";

export const ensureDefaultAdminAccount = async () => {
  const username = (process.env.DEFAULT_ADMIN_USERNAME || "admin").trim().toLowerCase();
  const password = process.env.DEFAULT_ADMIN_PASSWORD || "admin123";
  const email = (process.env.DEFAULT_ADMIN_EMAIL || "admin@launcher.local").trim().toLowerCase();

  const hashedPassword = await bcrypt.hash(password, 10);

  const [byUsername, byEmail] = await Promise.all([
    User.findOne({ username }),
    User.findOne({ email })
  ]);

  let adminUser = byUsername || byEmail;

  if (!adminUser) {
    adminUser = await User.create({
      name: username,
      username,
      email,
      password: hashedPassword,
      isLocked: false,
      role: "admin"
    });

    console.log(`Default admin created: username=${username}, password=${password}`);
    return;
  }

  adminUser.name = username;
  adminUser.username = username;
  const isEmailOwnedByAnotherUser =
    byEmail && byEmail._id.toString() !== adminUser._id.toString();

  if (!isEmailOwnedByAnotherUser) {
    adminUser.email = email;
  }

  adminUser.password = hashedPassword;
  adminUser.isLocked = false;
  adminUser.role = "admin";
  await adminUser.save();

  console.log(`Default admin ready: username=${username}, password=${password}`);
};

export const ensureDefaultCategories = async () => {
  const defaults = [
    "Khác",
    "Âm thanh",
    "Điện tử",
    "Thời trang",
    "Gia dụng",
    "Đời sống",
    "Phụ kiện máy tính"
  ];

  for (const name of defaults) {
    const nameKey = name.trim().toLowerCase();
    const found = await Category.findOne({ nameKey });

    if (!found) {
      await Category.create({ name, description: `Danh mục ${name}` });
      continue;
    }

    if (!found.isActive) {
      found.isActive = true;
      await found.save();
    }
  }
};
