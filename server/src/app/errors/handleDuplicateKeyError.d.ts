import type { mongo } from "mongoose";
import type { IGenericErrorResponse } from "../interfaces/error.interface.js";
declare const handleDuplicateKeyError: (error: mongo.MongoServerError) => IGenericErrorResponse;
export default handleDuplicateKeyError;
//# sourceMappingURL=handleDuplicateKeyError.d.ts.map