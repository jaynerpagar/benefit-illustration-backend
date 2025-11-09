import logger from '../../utils/logger.js';
import config from '../config/default.js';

const isProduction = config.env === 'production';

const errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  const statusCode = err.statusCode || err.status || 500;
  const errorCode = err.code || 'INTERNAL_ERROR';
  const message = err.message || 'An unexpected error occurred.';

  const logPayload = {
    message,
    code: errorCode,
    statusCode,
    method: req.method,
    url: req.originalUrl,
    stack: err.stack
  };

  const logMessage = `${req.method} ${req.originalUrl} -> ${statusCode} [${errorCode}] ${message}`;

  if (statusCode >= 500) {
    logger.error(logMessage, logPayload);
  } else if (statusCode >= 400) {
    logger.warn(logMessage, logPayload);
  } else {
    logger.info(logMessage, logPayload);
  }

  const response = {
    message: statusCode >= 500 && isProduction ? 'An unexpected error occurred.' : message
  };

  if (errorCode && statusCode < 500) {
    response.code = errorCode;
  }

  if (!isProduction && err.stack) {
    response.stack = err.stack;
  }

  if (Array.isArray(err.details)) {
    response.details = err.details;
  }

  res.status(statusCode).json(response);
};

export default errorHandler;
