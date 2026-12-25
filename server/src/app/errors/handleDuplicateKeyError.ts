import type { mongo } from "mongoose";

import type {
  IErrorSource,
  IGenericErrorResponse,
} from "../interfaces/error.interface.js";

const handleDuplicateKeyError = (
  error: mongo.MongoServerError
): IGenericErrorResponse => {
  const field = Object.keys(
    error.keyPattern ?? error.keyValue ?? {}
  )[0];

  const errorSources: IErrorSource[] = [
    {
      path: field || "",
      message: field
        ? "A record with this " + field + " already exists"
        : "A duplicate record already exists",
    },
  ];

  return {
    statusCode: 409,
    message: "Duplicate Key Error",
    errorSources,
  };
};

export default handleDuplicateKeyError;