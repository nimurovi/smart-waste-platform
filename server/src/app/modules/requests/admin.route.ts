import { Router } from "express";
import { allowRoles, principal } from "../../middlewares/authorize.js";
import sendResponse from "../../utils/sendResponse.js";
import { decisionSchema, activeOperators, decide } from "./admin.service.js";
import { listRequests, requestDetails } from "./request.read.js";

export const adminRequestRoutes = Router();
adminRequestRoutes.use(allowRoles("ADMIN"));
adminRequestRoutes.get("/", async (req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: "All requests",
    ...(await listRequests(principal(res), req.query)),
  });
});
adminRequestRoutes.get("/operators", async (_req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: "Active Operators",
    data: await activeOperators(),
  });
});
adminRequestRoutes.get("/:id", async (req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: "Request review",
    data: await requestDetails(principal(res), req.params.id, "staff"),
  });
});
adminRequestRoutes.patch("/:id/decision", async (req, res) => {
  const data = await decide(principal(res), req.params.id, decisionSchema.parse(req.body));
  sendResponse(res, { statusCode: 200, message: "Decision saved", data });
});
