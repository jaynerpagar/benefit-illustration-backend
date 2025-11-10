import dotenv from 'dotenv';
import { Sequelize } from 'sequelize';
import logger from '../../utils/logger.js';
import config from './default.js';

dotenv.config();

const { database: databaseConfig } = config;
const isTest = process.env.NODE_ENV === 'test';

const defineOptions = {
  underscored: false,
  freezeTableName: false
};

const buildConnectionString = () => {
  if (databaseConfig.url) {
    return databaseConfig.url;
  }

  const user = encodeURIComponent(databaseConfig.user || 'root');
  const passwordSegment = databaseConfig.password ? `:${encodeURIComponent(databaseConfig.password)}` : '';
  const host = databaseConfig.host || '127.0.0.1';
  const port = databaseConfig.port || 3306;
  const name = databaseConfig.name || 'benefit_illustration';

  return `mysql://${user}${passwordSegment}@${host}:${port}/${name}`;
};

let sequelizeInstance;

if (isTest) {
  sequelizeInstance = new Sequelize('sqlite::memory:', {
    dialect: 'sqlite',
    logging: false,
    define: defineOptions
  });
} else {
  const connectionString = buildConnectionString();

  if (!databaseConfig.url) {
    logger.warn(
      `DATABASE_URL is not set. Using derived connection for ${databaseConfig.host || '127.0.0.1'}:${databaseConfig.port || 3306}/${databaseConfig.name || 'benefit_illustration'}`
    );
  }

  sequelizeInstance = new Sequelize(connectionString, {
    dialect: 'mysql',
    logging: process.env.NODE_ENV === 'development' ? (msg) => logger.debug(msg) : false,
    define: defineOptions
  });
}

export const sequelize = sequelizeInstance;

export default sequelizeInstance;
