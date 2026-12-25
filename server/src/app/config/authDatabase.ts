import mongoose from "mongoose";

import { mongodbAdapter } from "@better-auth/mongo-adapter";

// Create Better Auth MongoDB adapter

function createAuthDatabase() {
  // Access the existing Mongoose connection

  const connection = mongoose.connection;

  // Access the native MongoDB database

  const db = connection.db;

  // Ensure MongoDB is connected

  if (connection.readyState !== 1 || !db) {
    throw new Error(
      "Connect to MongoDB before initializing Better Auth."
    );
  }

  // Create adapter using the existing MongoDB client

  return mongodbAdapter(db, {
    client: connection.getClient(),
  });
}

export default createAuthDatabase;