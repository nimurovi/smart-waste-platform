import type mongoose from "mongoose";

import type {
  IErrorSource,
  IGenericErrorResponse,
} from "../interfaces/error.interface.js";

const handleValidationError = (
  error: mongoose.Error.ValidationError
): IGenericErrorResponse => {
  const errorSources: IErrorSource[] = Object.entries(
    error.errors
  ).map(([path, issue]) => {
    return {
      path,
      message:
        issue.name === "CastError"
          ? "Invalid value"
          : issue.message,
    };
  });

  const statusCode = 400;

  return {
    statusCode,
    message: "Validation Error",
    errorSources,
  };
};

export default handleValidationError;