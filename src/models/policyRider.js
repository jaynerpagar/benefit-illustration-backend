import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const PolicyRider = sequelize.define('PolicyRider', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  policyId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'policies',
      key: 'id'
    }
  },
  riderId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'riders',
      key: 'id'
    }
  }
}, {
  tableName: 'policy_riders'
});

export default PolicyRider;
export { PolicyRider };
