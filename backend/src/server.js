import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.js";
import { ensureDefaultAdminAccount, ensureDefaultCategories } from "./config/ensureDefaultData.js";

const PORT = Number(process.env.PORT || 5000);

const bootstrap = async () => {
  try {
    await connectDB();
    await ensureDefaultCategories();
    await ensureDefaultAdminAccount();

    app.listen(PORT, () => {
      console.log(`Backend server listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start backend", error);
    process.exit(1);
  }
};

bootstrap();
