import dotenv from "dotenv";
import path from "node:path";
dotenv.config({
    path: path.join(process.cwd(), ".env"),
});
const config = {
    nodeEnv: process.env.NODE_ENV || "development",
    port: Number(process.env.PORT) || 5000,
    clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
    databaseUrl: process.env.DATABASE_URL,
};
export default config;
//# sourceMappingURL=index.js.map