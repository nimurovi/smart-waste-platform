import { Router, type RequestHandler } from "express";
import { allowRoles } from "../../middlewares/authorize.js";
import uploadImage from "../../middlewares/uploadImage.js";
import sendResponse from "../../utils/sendResponse.js";
import * as service from "./catalog.service.js";
import type { Kind } from "./catalog.model.js";

export const publicCatalog = Router();
const activeList =
  (kind: Kind): RequestHandler =>
  async (_req, res) => {
    res.set("Cache-Control", "no-store");
    sendResponse(res, {
      statusCode: 200,
      message: "Available " + kind,
      data: await service.available(kind),
    });
  };
publicCatalog.get("/categories", activeList("categories"));
publicCatalog.get("/areas", activeList("areas"));

export function registerCatalogRoutes(protectedRoutes: Router) {
  protectedRoutes.get("/catalog/centers", allowRoles("OPERATOR", "ADMIN"), activeList("centers"));
  for (const kind of ["categories", "areas", "centers"] as const) {
    const group = Router();
    group.use(allowRoles("ADMIN"));
    group.get("/", async (req, res) => {
      sendResponse(res, {
        statusCode: 200,
        message: "Directory",
        ...(await service.directory(kind, req.query)),
      });
    });
    group.get("/:id", async (req, res) => {
      sendResponse(res, {
        statusCode: 200,
        message: "Details",
        data: await service.details(kind, req.params.id),
      });
    });
    const write =
      (edit: boolean): RequestHandler =>
      async (req, res) => {
        const data = await service.save(
          kind,
          req.body,
          req.file,
          edit ? String(req.params.id) : undefined,
        );
        sendResponse(res, {
          statusCode: edit ? 200 : 201,
          message: edit ? "Changes saved" : "Entry created",
          data,
        });
      };
    if (kind === "categories") {
      group.post("/", uploadImage({ required: true }), write(false));
      group.patch("/:id", uploadImage(), write(true));
    } else {
      group.post("/", write(false));
      group.patch("/:id", write(true));
    }
    group.patch("/:id/status", async (req, res) => {
      const data = await service.setActive(kind, req.params.id, req.body);
      sendResponse(res, { statusCode: 200, message: "Availability updated", data });
    });
    group.delete("/:id", async (req, res) => {
      const data = await service.remove(kind, req.params.id, req.body);
      sendResponse(res, { statusCode: 200, message: "Entry " + data.action, data });
    });
    protectedRoutes.use("/admin/" + kind, group);
  }
}
