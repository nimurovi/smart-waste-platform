import type { Response } from "express";

import type { IApiResponse } from "../interfaces/response.interface.js";

const sendResponse = <T>(
  res: Response,
  responseData: IApiResponse<T>
): void => {
  const { statusCode, message, data, meta } = responseData;

  res.status(statusCode).json({
    success: true,
    message,
    ...(meta && { meta }),
    data,
  });
};

export default sendResponse;