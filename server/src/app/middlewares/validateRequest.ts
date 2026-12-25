import type { RequestHandler } from "express";
import type { ZodType } from "zod";

const validateRequest = (
  schema: ZodType
): RequestHandler => {
  return async (req, res, next) => {
    const validatedData = await schema.parseAsync({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    res.locals.validated = validatedData;

    next();
  };
};

export default validateRequest;