const sendResponse = (res, responseData) => {
    const { statusCode, message, data, meta } = responseData;
    res.status(statusCode).json({
        success: true,
        message,
        ...(meta && { meta }),
        data,
    });
};
export default sendResponse;
//# sourceMappingURL=sendResponse.js.map