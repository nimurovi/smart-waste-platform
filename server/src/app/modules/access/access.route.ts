import { customerPhotoRoutes } from "./customer-photo.route.js";
import { assistantRoutes } from "../assistant/assistant.route.js";
import { recyclingRoutes } from "../requests/recycling.route.js";
import { paymentRoutes } from "../payments/payment.route.js";
import { assignedRoutes } from "../requests/assigned.route.js";
import { adminRequestRoutes } from "../requests/admin.route.js";
import { notificationRoutes } from "../notifications/notification.route.js";
import { pickupRoutes } from "../requests/request.route.js";
import { registerCatalogRoutes } from "../catalog/catalog.route.js";
import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { privateRoutes } from "../../routes/index.js";
import sendResponse from "../../utils/sendResponse.js";
import { authenticate, allowRoles, principal } from "../../middlewares/authorize.js";
import { userRoles, type Auth } from "../auth/auth.js";
import { phoneSchema } from "../auth/auth.validation.js";
import { dashboard } from "../reports/dashboard.service.js";
import { listRequests, requestDetails } from "../requests/request.read.js";
import { authDatabase, unauthenticated } from "./access.service.js";

import { operatorRoutes } from "../operators/operator.route.js";
import { changePassword } from "../operators/operator.validation.js";
import { replaceTemporaryPassword } from "../auth/operator-credentials.js";
import AppError from "../../errors/AppError.js";

const profile = z.strictObject({
  name: z.string().trim().min(1).max(100),
  phone: phoneSchema,
});

export function registerAccessRoutes(auth: Auth) {
  const protectedRoutes = Router();
  protectedRoutes.use(authenticate(auth));

  protectedRoutes.get("/me", (_req, res) => {
    sendResponse(res, { statusCode: 200, message: "Your account", data: principal(res) });
  });

  protectedRoutes.post("/me/first-password", allowRoles("OPERATOR"), async (req, res) => {
    const actor = principal(res);
    if (!actor.mustChangePassword) throw new AppError(409, "Setup is already complete.");
    await replaceTemporaryPassword(actor.id, changePassword.parse(req.body));
    sendResponse(res, { statusCode: 200, message: "Sign in with your new password.", data: null });
  });

  protectedRoutes.use((_req, res, next) => {
    if (principal(res).mustChangePassword) {
      throw new AppError(403, "Replace the temporary password before opening this page.");
    }
    next();
  });
  protectedRoutes.use("/me/photo", allowRoles("CUSTOMER"), customerPhotoRoutes);
  protectedRoutes.use("/assistant", allowRoles("CUSTOMER"), assistantRoutes);
  protectedRoutes.use("/payments", paymentRoutes);
  protectedRoutes.use("/operator/requests", assignedRoutes);
  protectedRoutes.use("/operator/recycling", recyclingRoutes);
  protectedRoutes.use("/admin/requests", adminRequestRoutes);
  protectedRoutes.use("/notifications", notificationRoutes);
  protectedRoutes.use("/admin/operators", operatorRoutes);
  registerCatalogRoutes(protectedRoutes);
  protectedRoutes.use("/requests", pickupRoutes);

  protectedRoutes.patch("/me", allowRoles("CUSTOMER"), async (req, res) => {
    const actor = principal(res);
    const changes = profile.parse(req.body);
    const result = await authDatabase()
      .collection("user")
      .updateOne(
        { _id: new Types.ObjectId(actor.id), isActive: true, role: actor.role },
        { $set: { ...changes, updatedAt: new Date() } },
      );
    if (!result.matchedCount) throw unauthenticated();
    sendResponse(res, {
      statusCode: 200,
      message: "Profile saved",
      data: { ...actor, ...changes },
    });
  });

  for (const role of userRoles) {
    protectedRoutes.get(
      "/dashboards/" + role.toLowerCase(),
      allowRoles(role),
      async (_req, res) => {
        sendResponse(res, {
          statusCode: 200,
          message: "Collection overview",
          data: await dashboard(principal(res)),
        });
      },
    );
  }

  protectedRoutes.get("/requests", async (req, res) => {
    sendResponse(res, {
      statusCode: 200,
      message: "Collection requests",
      ...(await listRequests(principal(res), req.query)),
    });
  });

  protectedRoutes.get("/requests/:id", async (req, res) => {
    sendResponse(res, {
      statusCode: 200,
      message: "Collection details",
      data: await requestDetails(principal(res), req.params.id),
    });
  });

  privateRoutes.use(protectedRoutes);
}
