import AppError from "../errors/AppError.js";
const notFound = (_req, _res, next) => {
    const error = new AppError(404, "API route not found");
    next(error);
};
export default notFound;
//# sourceMappingURL=notFound.js.map