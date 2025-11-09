import dotenv from 'dotenv';
import { Sequelize } from 'sequelize';
import logger from '../../utils/logger.js';

dotenv.config();

const { DATABASE_URL } = process.env;
const isTest = process.env.NODE_ENV === 'test';

const defineOptions = {
  underscored: false,
  freezeTableName: false
};

let sequelizeInstance;

if (isTest) {
  sequelizeInstance = new Sequelize('sqlite::memory:', {
    dialect: 'sqlite',
    logging: false,
    define: defineOptions
  });
} else {
  if (!DATABASE_URL) {
    logger.warn('DATABASE_URL is not set. Falling back to local development connection.');
  }

  const connectionString = DATABASE_URL || 'mysql://root:password@localhost:3306/benefit_illustration';

  sequelizeInstance = new Sequelize(connectionString, {
    dialect: 'mysql',
    logging: process.env.NODE_ENV === 'development' ? (msg) => logger.debug(msg) : false,
    define: defineOptions
  });
}

export const sequelize = sequelizeInstance;

export default sequelizeInstance;
