import dotenv from "dotenv";
import { z } from "zod";

// Load environment variables

dotenv.config({ quiet: true });

// Reusable required string validation

const requiredText = z.string().trim().min(1);

// Validate HTTP and HTTPS origins

const origin = requiredText
  .refine((value) => {
    if (!URL.canParse(value)) {
      return false;
    }

    const url = new URL(value);

    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
    );
  })
  .transform((value) => new URL(value).origin);

// Reusable environment validation function

function readEnv<T extends z.ZodType>(
  schema: T
): z.output<T> {
  const result = schema.safeParse(process.env);

  if (!result.success) {
    const names = result.error.issues.map(
      (issue) => issue.path.join(".")
    );

    throw new Error(
      "Missing or invalid environment variables: " +
        [...new Set(names)].join(", ")
    );
  }

  return result.data;
}

// Validate application environment variables

const env = readEnv(
  z.object({
    // Application configuration

    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    PORT: z.coerce
      .number()
      .int()
      .min(1)
      .max(65535)
      .default(5000),

    CLIENT_URL: origin,

    // MongoDB configuration

    DATABASE_URL: requiredText.regex(
      /^mongodb(?:\+srv)?:\/\/[^\s/]+/
    ),

    // Cloudinary configuration

    CLOUDINARY_CLOUD_NAME: requiredText,

    CLOUDINARY_API_KEY: requiredText,

    CLOUDINARY_API_SECRET: requiredText,

    // Better Auth configuration

    BETTER_AUTH_SECRET: requiredText.min(32),

    BETTER_AUTH_URL: origin,
  })
);

// Google OAuth configuration

function loadGoogleConfig() {
  // Keep automated tests independent of Google OAuth

  if (env.NODE_ENV === "test") {
    return undefined;
  }

  // Validate Google credentials

  const google = readEnv(
    z.object({
      GOOGLE_CLIENT_ID: requiredText.endsWith(
        ".apps.googleusercontent.com"
      ),

      GOOGLE_CLIENT_SECRET: requiredText,
    })
  );

  return {
    clientId: google.GOOGLE_CLIENT_ID,

    clientSecret: google.GOOGLE_CLIENT_SECRET,
  };
}

// Centralized application configuration

const config = {
  // Application

  nodeEnv: env.NODE_ENV,

  port: env.PORT,

  clientUrl: env.CLIENT_URL,

  // MongoDB

  databaseUrl: env.DATABASE_URL,

  // Cloudinary

  cloudinary: {
    cloud_name: env.CLOUDINARY_CLOUD_NAME,

    api_key: env.CLOUDINARY_API_KEY,

    api_secret: env.CLOUDINARY_API_SECRET,
  },

  // Better Auth

  betterAuth: {
    baseURL: env.BETTER_AUTH_URL,

    secret: env.BETTER_AUTH_SECRET,
  },

  // Google OAuth

  google: loadGoogleConfig(),
};

export default config;