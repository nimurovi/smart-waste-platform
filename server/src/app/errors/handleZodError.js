const handleZodError = (error) => {
    const errorSources = error.issues.map((issue) => {
        return {
            path: issue.path.map(String).join("."),
            message: issue.message,
        };
    });
    return {
        statusCode: 400,
        message: "Validation Error",
        errorSources,
    };
};
export default handleZodError;
//# sourceMappingURL=handleZodError.js.map