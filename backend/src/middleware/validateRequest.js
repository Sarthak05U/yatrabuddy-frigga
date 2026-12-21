const { AppError } = require('./errorMiddleware');

function validateRequest(schema, source = 'body') {
  return (req, res, next) => {
    const input = req[source] ?? {};
    const result = schema.safeParse(input);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid request data', details));
    }

    if (source === 'body') {
      req.body = result.data;
    } else {
      req.validated = { ...req.validated, [source]: result.data };
    }

    next();
  };
}

module.exports = { validateRequest };