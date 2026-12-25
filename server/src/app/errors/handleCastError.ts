import type mongoose from "mongoose";

import type {
  IErrorSource,
  IGenericErrorResponse,
} from "../interfaces/error.interface.js";

const handleCastError = (
  error: mongoose.Error.CastError
): IGenericErrorResponse => {
  const message =
    error.kind === "ObjectId"
      ? "Invalid ObjectId"
      : "Invalid field value";

  const errorSources: IErrorSource[] = [
    {
      path: error.path,
      message: message,
    },
  ];

  return {
    statusCode: 400,
    message: "Invalid Input",
    errorSources,
  };
};

export default handleCastError;