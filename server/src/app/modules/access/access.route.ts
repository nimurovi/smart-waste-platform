import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { privateRoutes } from "../../routes/index.js";
import sendResponse from "../../utils/sendResponse.js";
import { authenticate, allowRoles, principal } from "../../middlewares/authorize.js";
import { userRoles, type Auth } from "../auth/auth.js";
import { phoneSchema } from "../auth/auth.validation.js";
import { dashboard, listRequests, requestDetails } from "../requests/request.read.js";
import { authDatabase, unauthenticated } from "./access.service.js";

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

  protectedRoutes.patch("/me", allowRoles("CUSTOMER"), async (req, res) => {
    const actor = principal(res);
    const changes = profile.parse(req.body);
    const result = await authDatabase().collection("user").updateOne(
      { _id: new Types.ObjectId(actor.id), isActive: true, role: actor.role },
      { $set: { ...changes, updatedAt: new Date() } }
    );
    if (!result.matchedCount) throw unauthenticated();
    sendResponse(res, { statusCode: 200, message: "Profile saved", data: { ...actor, ...changes } });
  });

  for (const role of userRoles) {
    protectedRoutes.get("/dashboards/" + role.toLowerCase(), allowRoles(role), async (_req, res) => {
      sendResponse(res, {
        statusCode: 200, message: "Collection overview", data: await dashboard(principal(res)),
      });
    });
  }

  protectedRoutes.get("/requests", async (req, res) => {
    sendResponse(res, {
      statusCode: 200, message: "Collection requests",
      ...await listRequests(principal(res), req.query),
    });
  });

  protectedRoutes.get("/requests/:id", async (req, res) => {
    sendResponse(res, {
      statusCode: 200, message: "Collection details",
      data: await requestDetails(principal(res), req.params.id),
    });
  });

  privateRoutes.use(protectedRoutes);
}
