import type mongoose from "mongoose";
import type { IGenericErrorResponse } from "../interfaces/error.interface.js";
declare const handleValidationError: (error: mongoose.Error.ValidationError) => IGenericErrorResponse;
export default handleValidationError;
//# sourceMappingURL=handleValidationError.d.ts.map