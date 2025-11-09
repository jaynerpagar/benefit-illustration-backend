import sequelize from '../config/database.js';
import logger from '../../utils/logger.js';
import User from './user.js';
import Policy from './policy.js';
import Rider from './rider.js';
import PolicyRider from './policyRider.js';

Policy.belongsToMany(Rider, {
  through: PolicyRider,
  foreignKey: 'policyId',
  otherKey: 'riderId'
});

Rider.belongsToMany(Policy, {
  through: PolicyRider,
  foreignKey: 'riderId',
  otherKey: 'policyId'
});

PolicyRider.belongsTo(Policy, { foreignKey: 'policyId' });
PolicyRider.belongsTo(Rider, { foreignKey: 'riderId' });

const models = {
  User,
  Policy,
  Rider,
  PolicyRider
};

export const syncDatabase = async (options = {}) => {
  const syncOptions = { ...options };
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    if (!syncOptions.force && !syncOptions.alter) {
      logger.info('Skipping automatic sync in production environment.');
      return;
    }

    if (syncOptions.force || syncOptions.alter) {
      logger.warn('Destructive sync options are not permitted in production. Ignoring force/alter flags.');
      delete syncOptions.force;
      delete syncOptions.alter;
    }
  }

  try {
    await sequelize.sync(syncOptions);
    logger.info('Database synchronized successfully.');
  } catch (error) {
    logger.error(`Failed to sync database: ${error.message}`);
    throw error;
  }
};

export { sequelize, models };
export default models;
