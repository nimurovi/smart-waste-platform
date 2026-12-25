import type { ZodError } from "zod";

import type {
  IErrorSource,
  IGenericErrorResponse,
} from "../interfaces/error.interface.js";

const handleZodError = (
  error: ZodError
): IGenericErrorResponse => {
  const errorSources: IErrorSource[] = error.issues.map(
    (issue) => {
      return {
        path: issue.path.map(String).join("."),
        message: issue.message,
      };
    }
  );

  return {
    statusCode: 400,
    message: "Validation Error",
    errorSources,
  };
};

export default handleZodError;