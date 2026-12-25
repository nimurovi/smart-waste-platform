import app from "./app.js";
import config from "./app/config/index.js";
import connectDatabase from "./app/config/db.js";
const startServer = async () => {
    try {
        // Connect to MongoDB
        await connectDatabase();
        // Start Express server
        app.listen(config.port, () => {
            console.log(`Server is running on http://localhost:${config.port}`);
        });
    }
    catch (error) {
        console.error("Failed to start server.");
        if (error instanceof Error) {
            console.error("Error type:", error.name);
        }
        process.exit(1);
    }
};
startServer();
//# sourceMappingURL=server.js.map