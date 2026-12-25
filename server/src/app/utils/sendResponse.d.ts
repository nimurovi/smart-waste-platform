import type { Response } from "express";
import type { IApiResponse } from "../interfaces/response.interface.js";
declare const sendResponse: <T>(res: Response, responseData: IApiResponse<T>) => void;
export default sendResponse;
//# sourceMappingURL=sendResponse.d.ts.map