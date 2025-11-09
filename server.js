import dotenv from 'dotenv';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import apiRouter from './routes/api.js';
import { sequelize } from './src/config/database.js';
import { syncDatabase } from './src/models/index.js';
import logger from './utils/logger.js';
import requestLogger from './src/middlewares/requestLogger.js';
import errorHandler from './src/middlewares/errorHandler.js';
import config from './src/config/default.js';

dotenv.config();

const app = express();
const PORT = config.server.port;

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(requestLogger);

app.use('/api', apiRouter);

app.use(errorHandler);

const startServer = async () => {
  try {
    await sequelize.authenticate();
    logger.info('Database connection established successfully.');
    await syncDatabase();
  } catch (error) {
    logger.error(`Unable to connect to the database: ${error.message}`);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    logger.info(`Benefit Illustration API listening on port ${PORT}`);
  });

  return server;
};


if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export { app, startServer };
export default app;
