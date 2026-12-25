const handleDuplicateKeyError = (error) => {
    const field = Object.keys(error.keyPattern ?? error.keyValue ?? {})[0];
    const errorSources = [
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
//# sourceMappingURL=handleDuplicateKeyError.js.map