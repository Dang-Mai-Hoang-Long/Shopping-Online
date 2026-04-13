import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import connectDB from "../config/db.js";
import User from "../models/User.js";

dotenv.config();

const [identifierArg, passwordArg, nameArg, emailArg] = process.argv.slice(2);

const normalize = (value) => String(value || "").trim().toLowerCase();

const main = async () => {
  if (!identifierArg || !passwordArg) {
    console.log("Usage: npm run seed:admin -- <username_or_email> <password> [name] [email]");
    process.exit(1);
  }

  await connectDB();

  const normalizedIdentifier = normalize(identifierArg);
  const username = normalizedIdentifier.includes("@")
    ? normalize(normalizedIdentifier.split("@")[0])
    : normalizedIdentifier;
  const email = normalize(emailArg || (normalizedIdentifier.includes("@") ? normalizedIdentifier : `${username}@launcher.local`));

  const existing = await User.findOne({
    $or: [{ username }, { email }]
  });

  if (existing) {
    existing.role = "admin";
    existing.username = username;
    existing.email = email;
    if (nameArg) existing.name = nameArg.trim();
    if (passwordArg) existing.password = await bcrypt.hash(passwordArg, 10);
    await existing.save();

    console.log(`Updated existing user as admin: username=${existing.username}, email=${existing.email}`);
    process.exit(0);
  }

  const password = await bcrypt.hash(passwordArg, 10);

  const user = await User.create({
    name: (nameArg || username || "Administrator").trim(),
    username,
    email,
    password,
    role: "admin"
  });

  console.log(`Created admin user: username=${user.username}, email=${user.email}`);
  process.exit(0);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
