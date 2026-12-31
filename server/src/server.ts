import app from "./app.js";
import config from "./app/config/index.js";
import { ensureReady } from "./app/bootstrap.js";

async function startServer(): Promise<void> {
  try {
    await ensureReady();
    app.listen(config.port, () => {
      console.log("Server is running on http://localhost:" + config.port);
    });
  } catch (error) {
    console.error("Failed to start server.");
    if (error instanceof Error) console.error("Error type:", error.name);
    process.exit(1);
  }
}

// The local CLI owns its port. Vercel uses the exported application.
if (process.env.VERCEL !== "1") {
  void startServer();
}

export default app;
