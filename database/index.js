import dotenv from 'dotenv';
import { Sequelize } from 'sequelize';
import logger from '../utils/logger.js';

dotenv.config();

const { DATABASE_URL } = process.env;

if (!DATABASE_URL) {
  logger.warn('DATABASE_URL is not set. Falling back to local development connection.');
}

const connectionString = DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/benefit_illustration';

const sequelize = new Sequelize(connectionString, {
  dialect: 'postgres',
  logging: process.env.NODE_ENV === 'development' ? (msg) => logger.debug(msg) : false
});

export default sequelize;
