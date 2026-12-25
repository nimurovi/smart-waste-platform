const validateRequest = (schema) => {
    return async (req, res, next) => {
        const validatedData = await schema.parseAsync({
            body: req.body,
            params: req.params,
            query: req.query,
        });
        res.locals.validated = validatedData;
        next();
    };
};
export default validateRequest;
//# sourceMappingURL=validateRequest.js.map