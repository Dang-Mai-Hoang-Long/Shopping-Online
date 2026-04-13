import "dotenv/config";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import {
  ensureDefaultAdminAccount,
  ensureDefaultCategories,
} from "../config/ensureDefaultData.js";
import seedProducts from "./seedProducts.js";
import seedSiteSettings from "./seedSiteSettings.js";

export const initDatabase = async () => {
  await connectDB();
  await ensureDefaultCategories();
  await ensureDefaultAdminAccount();
  await seedProducts({ skipConnect: true });
  await seedSiteSettings({ skipConnect: true });
};

const runInitDatabaseCli = async () => {
  try {
    await initDatabase();
    console.log("Database initialized successfully.");
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Database initialization failed:", error);

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    process.exit(1);
  }
};

const isDirectRun =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isDirectRun) {
  runInitDatabaseCli();
}

export default initDatabase;
