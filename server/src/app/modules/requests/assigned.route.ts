import { Router } from "express";
import { allowRoles, principal } from "../../middlewares/authorize.js";
import sendResponse from "../../utils/sendResponse.js";
import { listRequests, requestDetails } from "./request.read.js";
import { scheduleSchema } from "./request.validation.js";
import { schedulePickup } from "./schedule.service.js";

export const assignedRoutes = Router();
assignedRoutes.use(allowRoles("OPERATOR"));

assignedRoutes.get("/", async (req, res) => {
  const result = await listRequests(principal(res), req.query);
  sendResponse(res, { statusCode: 200, message: "Your assigned pickups", ...result });
});
assignedRoutes.get("/:id", async (req, res) => {
  const data = await requestDetails(principal(res), req.params.id);
  sendResponse(res, { statusCode: 200, message: "Assigned pickup", data });
});
assignedRoutes.patch("/:id/schedule", async (req, res) => {
  const data = await schedulePickup(principal(res), req.params.id, scheduleSchema.parse(req.body));
  sendResponse(res, { statusCode: 200, message: "Pickup scheduled", data });
});
