import mongoose from "mongoose";

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGO_URI is missing. Please set it in your .env file.");
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    return mongoose.connection;
  }

  const conn = await mongoose.connect(mongoUri, {
    dbName: process.env.MONGO_DB_NAME || "launcher_shop",
  });

  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn.connection;
};

export default connectDB;
