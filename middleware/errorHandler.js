const multer = require('multer');
const { isApiRequest } = require('./isLoggedIn');

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal server error';

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = `File too large. Maximum allowed size is ${process.env.UPLOAD_MAX_SIZE_MB || 5} MB.`;
    }
  } else if (err.code === 'EBADCSRFTOKEN' || err.message === 'invalid csrf token') {
    statusCode = 403;
    message = 'Invalid or expired security token. Please refresh the page and try again.';
  } else if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409;
    message = err.errors && err.errors[0] ? err.errors[0].message : 'Duplicate record exists.';
  } else if (err.name === 'SequelizeValidationError') {
    statusCode = 400;
    message = err.errors ? err.errors.map((e) => e.message).join('; ') : 'Validation error.';
  }

  if (process.env.NODE_ENV !== 'test' && statusCode >= 500) {
    console.error('[ErrorHandler]', err);
  }

  const safeMessage =
    process.env.NODE_ENV === 'production' && statusCode >= 500
      ? 'An unexpected error occurred. Please try again later.'
      : message;

  if (isApiRequest(req)) {
    return res.status(statusCode).json({
      success: false,
      message: safeMessage,
    });
  }

  return res.status(statusCode).render('errors/500', {
    title: `Error ${statusCode}`,
    statusCode,
    message: safeMessage,
  });
}

module.exports = errorHandler;
