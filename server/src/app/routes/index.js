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
export default router;
//# sourceMappingURL=index.js.map