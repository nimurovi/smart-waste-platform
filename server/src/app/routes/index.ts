import { paymentCallbacks } from "../modules/payments/payment.route.js";
import { publicCatalog } from "../modules/catalog/catalog.route.js";
import { Router } from "express";

const router = Router();

// Health Check API
router.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is healthy",
    timestamp: new Date().toISOString(),
  });
});

// Registered after the database and Better Auth are ready.
export const privateRoutes = Router();
router.use("/catalog", publicCatalog);
router.use("/payments", paymentCallbacks);
router.use(privateRoutes);

export default router;
