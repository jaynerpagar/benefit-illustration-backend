import logger from '../../utils/logger.js';

const requestLogger = (req, res, next) => {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationNs = process.hrtime.bigint() - start;
    const durationMs = Number(durationNs) / 1e6;
    const { method, originalUrl } = req;
    const { statusCode } = res;

    const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';

    logger.log(
      level,
      `${method} ${originalUrl} ${statusCode} ${durationMs.toFixed(2)}ms`
    );
  });

  next();
};

export default requestLogger;
