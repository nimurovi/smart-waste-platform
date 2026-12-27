import { Router } from "express";
import { allowRoles, principal } from "../../middlewares/authorize.js";
import sendResponse from "../../utils/sendResponse.js";
import { recyclingQueue, sortPickup } from "./recycling.service.js";
import { sortingCommand } from "./recycling.validation.js";

export const recyclingRoutes = Router();
recyclingRoutes.use(allowRoles("OPERATOR"));
recyclingRoutes.get("/", async (req, res) => {
  const result = await recyclingQueue(principal(res), req.query);
  sendResponse(res, { statusCode: 200, message: "Assigned recycling", ...result });
});
recyclingRoutes.patch("/:id", async (req, res) => {
  const data = await sortPickup(principal(res), req.params.id, sortingCommand.parse(req.body));
  sendResponse(res, { statusCode: 200, message: "Recycling updated", data });
});
