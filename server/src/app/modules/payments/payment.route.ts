import { Router } from "express";
import { z } from "zod";
import config from "../../config/index.js";
import { allowRoles, principal } from "../../middlewares/authorize.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  checkout,
  details,
  history,
  reconcile,
  referencePattern,
  resume,
} from "./payment.service.js";

export const paymentRoutes = Router();
paymentRoutes.use(allowRoles("CUSTOMER"));
paymentRoutes.get("/", async (req, res) => {
  const { page } = z
    .strictObject({
      page: z
        .string()
        .regex(/^[1-9]\d{0,5}$/)
        .default("1"),
    })
    .parse(req.query);
  sendResponse(res, {
    statusCode: 200,
    message: "Your payments",
    ...(await history(principal(res), Number(page))),
  });
});
paymentRoutes.get("/:id", async (req, res) => {
  const data = await details(principal(res), req.params.id);
  sendResponse(res, { statusCode: 200, message: "Payment details", data });
});
paymentRoutes.post("/checkout/:requestId", async (req, res) => {
  const { postcode } = z
    .strictObject({
      postcode: z
        .string()
        .trim()
        .regex(/^\d{4}$/),
    })
    .parse(req.body);
  const data = await checkout(principal(res), req.params.requestId, postcode);
  sendResponse(res, { statusCode: 200, message: "Checkout", data });
});
paymentRoutes.post("/:id/check", async (req, res) => {
  z.strictObject({}).parse(req.body ?? {});
  const actor = principal(res),
    id = req.params.id;
  await details(actor, id);
  await reconcile(id);
  sendResponse(res, { statusCode: 200, message: "Payment status", data: await details(actor, id) });
});
paymentRoutes.post("/:id/resume", async (req, res) => {
  z.strictObject({}).parse(req.body ?? {});
  sendResponse(res, {
    statusCode: 200,
    message: "Checkout",
    data: await resume(principal(res), req.params.id),
  });
});

// Neither the return path nor POST fields authorize a status change.
export const paymentCallbacks = Router();
paymentCallbacks.post("/ipn", async (req, res) => {
  const id = z.string().regex(referencePattern).parse(req.body?.tran_id);
  const done = await reconcile(id);
  res
    .status(done ? 200 : 503)
    .type("text")
    .send(done ? "OK" : "Pending");
});
paymentCallbacks.post("/return/:id/:outcome", async (req, res) => {
  const id = z.string().regex(referencePattern).parse(req.params.id);
  z.enum(["success", "fail", "cancel"]).parse(req.params.outcome);
  try {
    await reconcile(id);
  } catch {
    // The authenticated result page can recheck an unresolved attempt.
  }
  res
    .set("Cache-Control", "no-store")
    .redirect(303, config.clientUrl + "/dashboard/payments/" + id);
});
