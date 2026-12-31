import AppError from "../../errors/AppError.js";

type Environment = Readonly<Record<string, string | undefined>>;

// Preview deployments can also have a production URL. Check the environment
// separately and never use request headers to construct the callback.
export function sandboxCallback(env: Environment): string {
  const configured = env.SSLCOMMERZ_CALLBACK_ORIGIN?.trim().replace(/\/$/, "");
  const hosted = env.VERCEL === "1" || Boolean(env.VERCEL_ENV);
  const mode = env.SW_PAYMENT_MODE;
  if (hosted || env.NODE_ENV === "production" || mode) {
    const host = env.VERCEL_PROJECT_PRODUCTION_URL;
    if (
      mode !== "vercel-sandbox-demo" ||
      env.NODE_ENV !== "production" ||
      env.VERCEL !== "1" ||
      env.VERCEL_ENV !== "production" ||
      !host ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) ||
      host.endsWith(".localhost") ||
      !configured ||
      configured !== "https://" + host
    )
      throw new AppError(503, "Sandbox checkout is disabled for this deployment.");
  }
  if (
    !configured ||
    !configured.startsWith("https://") ||
    !URL.canParse(configured) ||
    new URL(configured).origin !== configured ||
    configured.length > 165
  )
    throw new AppError(503, "SSLCommerz sandbox is not configured.");
  return configured;
}
