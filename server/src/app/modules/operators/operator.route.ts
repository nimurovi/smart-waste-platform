import { Router } from "express";
import { allowRoles } from "../../middlewares/authorize.js";
import uploadImage from "../../middlewares/uploadImage.js";
import sendResponse from "../../utils/sendResponse.js";
import { provisionOperator } from "../auth/operator-credentials.js";
import { changeStatus, createOperator, editOperator } from "./operator.validation.js";
import * as operators from "./operator.service.js";

export const operatorRoutes = Router();
operatorRoutes.use(allowRoles("ADMIN"));

operatorRoutes.get("/", async (req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: "Operators",
    ...(await operators.listOperators(req.query)),
  });
});

operatorRoutes.post("/", async (req, res) => {
  const data = await provisionOperator(createOperator.parse(req.body));
  sendResponse(res, { statusCode: 201, message: "Operator created", data });
});

operatorRoutes.get("/:id", async (req, res) => {
  const details = await operators.getOperator(req.params.id, req.query);
  sendResponse(res, { statusCode: 200, message: "Operator details", ...details });
});

operatorRoutes.patch("/:id", async (req, res) => {
  const data = await operators.editDetails(req.params.id, editOperator.parse(req.body));
  sendResponse(res, { statusCode: 200, message: "Contact details saved", data });
});

operatorRoutes.patch("/:id/status", async (req, res) => {
  const data = await operators.setActive(req.params.id, changeStatus.parse(req.body).isActive);
  sendResponse(res, { statusCode: 200, message: "Access updated", data });
});

operatorRoutes.put("/:id/photo", uploadImage({ required: true }), async (req, res) => {
  await operators.changePhoto(String(req.params.id), req.file);
  sendResponse(res, { statusCode: 200, message: "Photo updated", data: null });
});

operatorRoutes.delete("/:id/photo", async (req, res) => {
  await operators.changePhoto(req.params.id);
  sendResponse(res, { statusCode: 200, message: "Photo removed", data: null });
});

operatorRoutes.delete("/:id", async (req, res) => {
  const data = await operators.removeOperator(req.params.id);
  sendResponse(res, { statusCode: 200, message: "Operator " + data.action, data });
});
