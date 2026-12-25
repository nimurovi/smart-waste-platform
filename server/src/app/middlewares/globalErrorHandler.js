import mongoose from "mongoose";
import { ZodError } from "zod";
import AppError from "../errors/AppError.js";
import handleValidationError from "../errors/handleValidationError.js";
import handleDuplicateKeyError from "../errors/handleDuplicateKeyError.js";
import handleCastError from "../errors/handleCastError.js";
import handleZodError from "../errors/handleZodError.js";
const globalErrorHandler = (error, req, res, next) => {
    // Forward errors if a response has already started
    if (res.headersSent) {
        return next(error);
    }
    // Default error response
    let errorResponse = {
        statusCode: 500,
        message: "Internal Server Error",
        errorSources: [
            {
                path: "",
                message: "Something went wrong",
            },
        ],
    };
    // Zod validation error
    if (error instanceof ZodError) {
        errorResponse = handleZodError(error);
    }
    // Mongoose validation error
    else if (error instanceof mongoose.Error.ValidationError) {
        errorResponse = handleValidationError(error);
    }
    // Mongoose cast error
    else if (error instanceof mongoose.Error.CastError) {
        errorResponse = handleCastError(error);
    }
    // MongoDB duplicate key error
    else if (error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000) {
        errorResponse = handleDuplicateKeyError(error);
    }
    // Custom application error
    else if (error instanceof AppError) {
        errorResponse = {
            statusCode: error.statusCode,
            message: error.message,
            errorSources: [
                {
                    path: "",
                    message: error.message,
                },
            ],
        };
    }
    // Invalid JSON request body
    else if (error instanceof SyntaxError &&
        "type" in error &&
        error.type === "entity.parse.failed") {
        errorResponse = {
            statusCode: 400,
            message: "Invalid JSON format",
            errorSources: [
                {
                    path: "",
                    message: "Please provide valid JSON data",
                },
            ],
        };
    }
    // Log unexpected errors
    if (errorResponse.statusCode >= 500) {
        console.error("Unexpected server error", {
            method: req.method,
            errorName: error instanceof Error ? error.name : "Unknown",
        });
    }
    // Send standardized error response
    res.status(errorResponse.statusCode).json({
        success: false,
        message: errorResponse.message,
        errorSources: errorResponse.errorSources,
    });
};
export default globalErrorHandler;
//# sourceMappingURL=globalErrorHandler.js.map