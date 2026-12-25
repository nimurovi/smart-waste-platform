import mongoose from "mongoose";
import config from "./index.js";
const connectDatabase = async () => {
    if (!config.databaseUrl) {
        throw new Error("DATABASE_URL is missing in environment variables");
    }
    await mongoose.connect(config.databaseUrl);
    console.log("MongoDB connected successfully!");
};
export default connectDatabase;
//# sourceMappingURL=db.js.map