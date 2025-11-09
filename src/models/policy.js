import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Policy = sequelize.define('Policy', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  type: {
    type: DataTypes.STRING,
    allowNull: false
  },
  min_age: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  max_age: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  min_premium: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  term_min: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  term_max: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  growth_rate: {
    type: DataTypes.DECIMAL(5, 4),
    allowNull: false,
    defaultValue: 0.04
  },
  base_charge_rate: {
    type: DataTypes.DECIMAL(5, 4),
    allowNull: false,
    defaultValue: 0.02
  },
  benefit_factor: {
    type: DataTypes.DECIMAL(5, 4),
    allowNull: false,
    defaultValue: 0.05
  }
}, {
  tableName: 'policies'
});

export default Policy;
export { Policy };
