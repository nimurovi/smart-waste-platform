import type { RequestHandler } from "express";
import AppError from "../errors/AppError.js";

const notFound: RequestHandler = (_req, _res, next) => {
  const error = new AppError(404, "API route not found");

  next(error);
};

export default notFound;