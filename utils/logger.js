import winston from 'winston';
import config from '../src/config/default.js';

const { combine, timestamp, printf, colorize, json } = winston.format;

const isProduction = config.env === 'production';

const logFormat = printf(({ level, message, timestamp: ts }) => `${ts} ${level}: ${message}`);

const logger = winston.createLogger({
  level: config.logging.level,
  format: isProduction ? combine(timestamp(), json()) : combine(timestamp(), logFormat),
  transports: [
    new winston.transports.Console({
      format: isProduction ? combine(timestamp(), json()) : combine(colorize(), timestamp(), logFormat)
    })
  ]
});

export default logger;
