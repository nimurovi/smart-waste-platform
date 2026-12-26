import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";
import { APIError, createAuthMiddleware } from "better-auth/api";

import config from "../../config/index.js";
import createAuthDatabase from "../../config/authDatabase.js";
import { phoneSchema, registrationSchema } from "./auth.validation.js";

export const userRoles = ["CUSTOMER", "OPERATOR", "ADMIN"] as const;

export type UserRole = (typeof userRoles)[number];

function createAuth() {
  return betterAuth({
    appName: "Smart Waste Collection & Recycling Platform",

    baseURL: config.betterAuth.baseURL,
    basePath: "/api/auth",
    secret: config.betterAuth.secret,

    trustedOrigins: [config.clientUrl],

    database: createAuthDatabase(),

    // Keep the browser session cookie. Only the API token carries the session ID.
    plugins: [
      jwt({
        disableSettingJwtHeader: true,
        jwt: {
          issuer: config.betterAuth.baseURL,
          audience: config.betterAuth.baseURL + "/api/v1",
          expirationTime: "5m",
          definePayload: ({ session }) => ({ sid: session.id }),
        },
      }),
    ],

    // Reject disabled accounts at session creation as well as on the private API.
    databaseHooks: {
      session: {
        create: {
          before: async (session, ctx) => {
            const user = await ctx?.context.internalAdapter.findUserById(session.userId);
            if (!user || !("isActive" in user) || user.isActive !== true) {
              throw new APIError("FORBIDDEN", { message: "Account access unavailable." });
            }
          },
        },
      },
    },

    // Email and password authentication
    emailAndPassword: {
      enabled: true,
    },

    // Google authentication
    socialProviders: config.google
      ? {
          google: {
            clientId: config.google.clientId,
            clientSecret: config.google.clientSecret,
          },
        }
      : {},

    // Prevent automatic account linking
    account: {
      accountLinking: {
        disableImplicitLinking: true,
      },
    },

    // Registration validation
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-up/email") {
          return;
        }

        const result = registrationSchema.safeParse(ctx.body);

        if (!result.success) {
          throw new APIError("BAD_REQUEST", {
            message:
              result.error.issues[0]?.message ??
              "Invalid registration details.",
          });
        }

        return {
          context: {
            body: {
              ...ctx.body,
              ...result.data,
            },
          },
        };
      }),
    },

    // Additional user information
    user: {
      additionalFields: {
        phone: {
          type: "string",
          required: false,
          validator: {
            input: phoneSchema,
          },
        },

        role: {
          type: [...userRoles],
          required: false,
          defaultValue: "CUSTOMER",
          input: false,
        },

        isActive: {
          type: "boolean",
          required: false,
          defaultValue: true,
          input: false,
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

export default createAuth;