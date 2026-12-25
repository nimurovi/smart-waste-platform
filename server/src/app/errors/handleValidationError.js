const handleValidationError = (error) => {
    const errorSources = Object.entries(error.errors).map(([path, issue]) => {
        return {
            path,
            message: issue.name === "CastError"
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
//# sourceMappingURL=handleValidationError.js.map