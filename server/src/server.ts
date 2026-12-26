import app from "./app.js";
import { registerAccessRoutes } from "./app/modules/access/access.route.js";

import config from "./app/config/index.js";

import connectDatabase from "./app/config/db.js";

import createAuth from "./app/modules/auth/auth.js";

import registerAuthRoutes from "./app/modules/auth/auth.route.js";

// Start application server

const startServer = async (): Promise<void> => {
  try {
    // Step 1: Connect to MongoDB

    await connectDatabase();

    // Step 2: Create Better Auth instance

    const auth = createAuth();

    // Step 3: Wait for Better Auth initialization

    await auth.$context;

    // Step 4: Register authentication routes

    registerAuthRoutes(auth);
    registerAccessRoutes(auth);

    // Step 5: Start Express server

    app.listen(config.port, () => {
      console.log(
        "Server is running on http://localhost:" +
          config.port
      );
    });
  } catch (error) {
    console.error("Failed to start server.");

    if (error instanceof Error) {
      console.error(
        "Error type:",
        error.name
      );
    }

    process.exit(1);
  }
};

startServer();