const handleCastError = (error) => {
    const message = error.kind === "ObjectId"
        ? "Invalid ObjectId"
        : "Invalid field value";
    const errorSources = [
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
//# sourceMappingURL=handleCastError.js.map