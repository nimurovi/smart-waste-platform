// Configuration for the full local test command. Integration fixtures replace
// the unreachable URL with an isolated MongoMemoryServer URI before connecting.
import { randomBytes } from "node:crypto";
Object.assign(process.env, {
  NODE_ENV: "test", PORT: "5000", CLIENT_URL: "http://localhost:3000",
  DATABASE_URL: "mongodb://127.0.0.1:1/no_live_database",
  CLOUDINARY_CLOUD_NAME: "test", CLOUDINARY_API_KEY: "test", CLOUDINARY_API_SECRET: "test",
  BETTER_AUTH_URL: "http://localhost:5000", BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  RUN_CLOUDINARY_TESTS: "0",
});
