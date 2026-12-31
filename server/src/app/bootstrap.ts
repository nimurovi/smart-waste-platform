import connectDatabase from "./config/db.js";
import createAuth from "./modules/auth/auth.js";
import registerAuthRoutes from "./modules/auth/auth.route.js";
import { registerAccessRoutes } from "./modules/access/access.route.js";

// One startup per warm process, including concurrent first requests.
let pending: Promise<void> | undefined;

async function initialize(): Promise<void> {
  let attachingRoutes = false;
  try {
    await connectDatabase();
    const auth = createAuth();
    await auth.$context;

    // Mutating the shared routers is synchronous. A partial registration
    // must never be retried on top of the same routers.
    attachingRoutes = true;
    registerAuthRoutes(auth);
    registerAccessRoutes(auth);
  } catch (error) {
    if (!attachingRoutes) pending = undefined;
    throw error;
  }
}

export function ensureReady(): Promise<void> {
  // Defer initialization until the promise has been stored.
  return (pending ??= Promise.resolve().then(initialize));
}
